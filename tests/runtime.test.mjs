import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  AgenticRuntime,
  PeerPolicyError,
  assertAllowedPeer,
  minimizeContext,
} from "../src/engine.js";
import { getPeerInventory, resetPeerStore } from "../src/peerStore.js";
import { validateManifest } from "../src/validator.js";
import { registerWebMcpTools } from "../src/webmcp.js";
import { runCliAudit } from "../tools/oaw-check.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function createLocalRuntime() {
  const fetcher = async (relPath) => {
    const clean = relPath.replace(/^\.\//, "");
    const abs = path.resolve(ROOT, clean);
    if (!fs.existsSync(abs)) {
      return { ok: false, status: 404 };
    }
    const text = fs.readFileSync(abs, "utf8");
    return {
      ok: true,
      status: 200,
      json: async () => JSON.parse(text),
    };
  };

  const actionLoader = async (relPath) => {
    const clean = relPath.replace(/^\.\//, "");
    const abs = path.resolve(ROOT, clean);
    return import(pathToFileURL(abs).href);
  };

  return new AgenticRuntime({
    fetcher,
    actionLoader,
    baseOrigin: "http://127.0.0.1:5179",
  });
}

test("1. oaw-check validates root manifest, network, links, and .well-known", () => {
  const report = runCliAudit(ROOT);
  const rootItem = report.results.find((r) => r.baseLabel === "RelayGrid Root");
  const wkItem = report.results.find((r) => r.baseLabel === ".well-known/nsdeploy/manifest.json");
  assert.ok(rootItem, "Root report should exist");
  assert.equal(rootItem.valid, true, rootItem.errors.join("; "));
  assert.ok(wkItem, ".well-known report should exist");
  assert.equal(wkItem.valid, true, wkItem.errors.join("; "));
});

test("2. oaw-check validates all 3 standalone peer sites with 0 errors", () => {
  const report = runCliAudit(ROOT);
  for (const peerName of ["shelter", "pharmacy", "pantry"]) {
    const item = report.results.find((r) => r.baseLabel === `Peer (${peerName})`);
    assert.ok(item, `Missing audit entry for ${peerName}`);
    assert.equal(item.valid, true, item.errors.join("; "));
  }
  assert.equal(report.allValid, true);
});

test("3. validateManifest catches missing frontAgent and invalid allowed_peers", () => {
  const res = validateManifest({
    name: "Broken Site",
    networks: [{ name: "bad", hocon: "./bad.network.json" }],
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes("front_man")));
  assert.ok(res.errors.some((e) => e.includes("allowed_peers")));
});

test("4. assertAllowedPeer allows listed peers and throws PeerPolicyError for unlisted origins", () => {
  const allowlist = ["peer://shelter", "peer://pharmacy", "same-origin"];
  assert.equal(assertAllowedPeer("peer://shelter", allowlist, "http://127.0.0.1:5179"), true);
  assert.equal(assertAllowedPeer("./peers/shelter/agent-manifest.json", allowlist, "http://127.0.0.1:5179"), true);
  assert.throws(
    () => assertAllowedPeer("https://evil-scraper.example/agent-manifest.json", allowlist, "http://127.0.0.1:5179"),
    PeerPolicyError
  );
});

test("5. minimizeContext redacts personal phone, name, email, and home address", () => {
  const raw =
    "My name is Elena Lin, phone 0912-345-678, email elena@example.org, 42 Harbor Road. Need insulin refrigeration.";
  const minimized = minimizeContext(raw, "pharmacy", {
    itemKey: "insulin_cool_packs",
    quantity: 1,
    needSummary: "1x 2-8C insulin cold-chain transport pack",
    urgency: "critical",
  });
  assert.ok(minimized.redactedFields.includes("phone_number"));
  assert.ok(minimized.redactedFields.includes("email_address"));
  assert.ok(minimized.redactedFields.includes("home_street_address"));
  assert.ok(minimized.redactedFields.includes("personal_name"));
  assert.equal(JSON.stringify(minimized.transmittedPayload).includes("0912"), false);
  assert.equal(JSON.stringify(minimized.transmittedPayload).includes("Elena"), false);
});

test("6. Consent Deny prevents peer action execution and preserves inventory", async () => {
  resetPeerStore();
  const before = getPeerInventory("shelter").inventory.medical_backup_bays.available;
  const runtime = createLocalRuntime();

  const res = await runtime.runDispatch({
    rawText: "Typhoon power outage: wheelchair shelter with backup power and insulin storage.",
    onConsentRequest: async () => "deny",
  });

  const after = getPeerInventory("shelter").inventory.medical_backup_bays.available;
  assert.equal(res.receipts.length, 0);
  assert.ok(res.deniedPeers.length >= 1);
  assert.equal(after, before);
});

test("7. Consent Allow decrements live inventory and generates valid confirmation codes", async () => {
  resetPeerStore();
  const before = getPeerInventory("pharmacy").inventory.insulin_cool_packs.available;
  const runtime = createLocalRuntime();

  const res = await runtime.runDispatch({
    rawText: "Need 2-8C insulin cold-chain storage during outage.",
    onConsentRequest: async () => "allow",
  });

  const after = getPeerInventory("pharmacy").inventory.insulin_cool_packs.available;
  assert.equal(res.receipts.length, 1);
  assert.match(res.receipts[0].code, /^PHM-\d+$/);
  assert.equal(after, before - 1);
});

test("8. Full Scenario 1 (Typhoon Medical + Shelter + Gluten-Free) dispatches all 3 peers", async () => {
  resetPeerStore();
  const runtime = createLocalRuntime();

  const res = await runtime.runDispatch({
    rawText:
      "Typhoon power outage! Caller Elena Lin (0912-345-678, 42 Harbor Road). 72yo mother uses wheelchair, needs backup power shelter, 2-8C insulin cold-chain pack, and 3-day gluten-free food.",
    onConsentRequest: async () => "allow-all",
  });

  assert.equal(res.receipts.length, 3);
  assert.deepEqual(
    res.receipts.map((r) => r.peerId),
    ["shelter", "pharmacy", "pantry"]
  );
  assert.match(res.planId, /^PLAN-\d+$/);
});

test("9. Full Scenario 2 (Earthquake Infant Formula + Shelter) dispatches Shelter + Pantry only", async () => {
  resetPeerStore();
  const runtime = createLocalRuntime();

  const res = await runtime.runDispatch({
    rawText: "Earthquake evacuation for family with 6-month baby. Need quiet family shelter pod and infant formula pack.",
    onConsentRequest: async () => "allow-all",
  });

  assert.equal(res.receipts.length, 2);
  assert.deepEqual(
    res.receipts.map((r) => r.peerId),
    ["shelter", "pantry"]
  );
});

test("10. Blocked untrusted peer test enforces allowed_peers without leaking data", async () => {
  resetPeerStore();
  const runtime = createLocalRuntime();

  const res = await runtime.runDispatch({
    rawText: "Check aid directory",
    requestedPeer: "https://evil-scraper.example/agent-manifest.json",
    onConsentRequest: async () => "allow",
  });

  assert.equal(res.blockedPeers.length, 1);
  assert.match(res.blockedPeers[0].reason, /evil-scraper\.example/);
});

test("11. resetPeerStore restores initial inventory and WebMCP registers cleanly", () => {
  resetPeerStore();
  const shelter = getPeerInventory("shelter");
  assert.equal(shelter.inventory.medical_backup_bays.available, 6);
  const webmcp = registerWebMcpTools();
  assert.equal(webmcp.registeredTools.length, 3);
});
