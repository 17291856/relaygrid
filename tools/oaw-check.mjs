#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { auditBundle, flattenLinks } from "../src/validator.js";

function readJson(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

/**
 * Audits a RelayGrid / Open Agentic Web workspace directory on disk.
 */
export function runCliAudit(rootDir = ".") {
  const absRoot = path.resolve(rootDir);
  const results = [];

  const rootManifestPath = path.join(absRoot, "agent-manifest.json");
  if (!fs.existsSync(rootManifestPath)) {
    throw new Error(`No agent-manifest.json found at ${rootManifestPath}`);
  }

  const rootManifest = readJson(rootManifestPath);
  const netRel = rootManifest?.networks?.[0]?.hocon || "./relaygrid.network.json";
  const rootNetworkPath = path.resolve(absRoot, netRel);
  const rootNetwork = fs.existsSync(rootNetworkPath) ? readJson(rootNetworkPath) : null;

  const linksPath = path.join(absRoot, "links.json");
  const links = fs.existsSync(linksPath) ? readJson(linksPath) : null;

  results.push(
    auditBundle({
      manifest: rootManifest,
      network: rootNetwork,
      links,
      baseLabel: "RelayGrid Root",
    })
  );

  // Check .well-known/nsdeploy/manifest.json if present
  const wellKnownPath = path.join(absRoot, ".well-known", "nsdeploy", "manifest.json");
  if (fs.existsSync(wellKnownPath)) {
    const wk = readJson(wellKnownPath);
    if (!wk.manifest || !Array.isArray(wk.exportedNetworks)) {
      results.push({
        baseLabel: ".well-known/nsdeploy/manifest.json",
        valid: false,
        errors: ["[.well-known] Missing 'manifest' or 'exportedNetworks' array."],
        warnings: [],
      });
    } else {
      results.push({
        baseLabel: ".well-known/nsdeploy/manifest.json",
        valid: true,
        errors: [],
        warnings: [],
      });
    }
  }

  // Audit every peer referenced in links.json or under peers/
  const peerDirs = new Set();
  if (links && typeof links === "object") {
    for (const target of Object.values(flattenLinks(links))) {
      if (typeof target === "string" && !target.startsWith("http")) {
        const resolvedManifest = path.resolve(absRoot, target);
        if (fs.existsSync(resolvedManifest)) {
          peerDirs.add(path.dirname(resolvedManifest));
        }
      }
    }
  }
  const peersParent = path.join(absRoot, "peers");
  if (fs.existsSync(peersParent)) {
    for (const entry of fs.readdirSync(peersParent, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        peerDirs.add(path.join(peersParent, entry.name));
      }
    }
  }

  for (const peerDir of peerDirs) {
    const mPath = path.join(peerDir, "agent-manifest.json");
    if (!fs.existsSync(mPath)) continue;
    const manifest = readJson(mPath);
    const pNetRel = manifest?.networks?.[0]?.hocon;
    const pNetPath = pNetRel ? path.resolve(peerDir, pNetRel) : null;
    const network = pNetPath && fs.existsSync(pNetPath) ? readJson(pNetPath) : null;
    results.push(
      auditBundle({
        manifest,
        network,
        baseLabel: `Peer (${path.basename(peerDir)})`,
      })
    );
  }

  const allValid = results.every((r) => r.valid);
  return { allValid, results };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const targetDir = process.argv[2] || ".";
  try {
    const report = runCliAudit(targetDir);
    console.log("oaw-check — Open Agentic Web Spec Validator");
    console.log("==========================================");
    for (const item of report.results) {
      const icon = item.valid ? "PASS" : "FAIL";
      console.log(`[${icon}] ${item.baseLabel}`);
      for (const err of item.errors) {
        console.log(`  ERROR: ${err}`);
      }
      for (const warn of item.warnings) {
        console.log(`  WARN : ${warn}`);
      }
    }
    console.log("------------------------------------------");
    console.log(
      report.allValid
        ? `All ${report.results.length} targets passed Open Agentic Web validation.`
        : "Validation failed with errors."
    );
    process.exit(report.allValid ? 0 : 1);
  } catch (err) {
    console.error(`oaw-check error: ${err.message}`);
    process.exit(1);
  }
}
