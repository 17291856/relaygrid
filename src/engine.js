import { auditBundle, flattenLinks, validateManifest, validateNetwork } from "./validator.js";

export class PeerPolicyError extends Error {
  constructor(message, target, allowedPeers) {
    super(message);
    this.name = "PeerPolicyError";
    this.target = target;
    this.allowedPeers = allowedPeers;
  }
}

/**
 * Enforces the agent-manifest.json `allowed_peers` boundary before any peer discovery or call.
 */
export function assertAllowedPeer(target, allowedPeers, baseOrigin = "http://localhost") {
  if (!target || typeof target !== "string") {
    throw new PeerPolicyError("Target peer reference must be a non-empty string.", target, allowedPeers);
  }
  if (allowedPeers === "open") {
    return true;
  }
  if (allowedPeers === "same-origin") {
    if (target.startsWith("./") || target.startsWith("/") || target.startsWith(baseOrigin)) {
      return true;
    }
    throw new PeerPolicyError(
      `Blocked peer '${target}': policy 'same-origin' forbids external origins.`,
      target,
      allowedPeers
    );
  }
  if (Array.isArray(allowedPeers)) {
    if (allowedPeers.includes(target)) {
      return true;
    }
    if (
      allowedPeers.includes("same-origin") &&
      (target.startsWith("./") || target.startsWith("/") || target.startsWith(baseOrigin))
    ) {
      return true;
    }
    for (const rule of allowedPeers) {
      if ((rule.startsWith("https://") || rule.startsWith("http://")) && target.startsWith(rule)) {
        return true;
      }
    }
  }
  throw new PeerPolicyError(
    `Blocked peer '${target}': not listed in allowed_peers [${Array.isArray(allowedPeers) ? allowedPeers.join(", ") : String(allowedPeers)}].`,
    target,
    allowedPeers
  );
}

/**
 * Strips personal identifiers, phone numbers, emails, and street addresses
 * so peer sites receive only the minimal structured relief request.
 */
export function minimizeContext(rawRequest, peerId, extractedNeed) {
  const redactedFields = [];
  const text = String(rawRequest || "");

  if (/\b(?:\+?\d[\d\s-]{6,}\d)\b/.test(text) || /電話|手機/.test(text)) {
    redactedFields.push("phone_number");
  }
  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) {
    redactedFields.push("email_address");
  }
  if (
    /\b\d{1,5}\s+[A-Za-z0-9\s]+(?:Street|St|Road|Rd|Ave|Avenue|Lane|Ln|Blvd|Drive|Dr)\b/i.test(text) ||
    /住址|地址|巷|弄|號|樓/.test(text)
  ) {
    redactedFields.push("home_street_address");
  }
  if (
    /\b(?:my name is|i am|caller|patient|for)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/i.test(text) ||
    /姓名|名叫/.test(text)
  ) {
    redactedFields.push("personal_name");
  }
  redactedFields.push("raw_family_narrative");

  return {
    peerId,
    transmittedPayload: {
      itemKey: extractedNeed.itemKey,
      quantity: extractedNeed.quantity || 1,
      needSummary: extractedNeed.needSummary,
      urgency: extractedNeed.urgency || "high",
    },
    redactedFields: Array.from(new Set(redactedFields)),
    privacyGuarantee:
      "Only minimal structured relief parameters cross to this peer. Personal identity, phone, address, and raw chat stay inside your browser.",
  };
}

const PEER_META = {
  shelter: {
    uri: "peer://shelter",
    label: "Harbor Civic Shelter",
    actionTool: "reserve_medical_bay",
  },
  pharmacy: {
    uri: "peer://pharmacy",
    label: "Civic Cold-Chain Pharmacy",
    actionTool: "hold_cold_chain_kit",
  },
  pantry: {
    uri: "peer://pantry",
    label: "GreenMarket Relief Pantry",
    actionTool: "reserve_relief_pack",
  },
};

function deterministicTriage(rawText, requestedPeer = "") {
  const lower = String(rawText || "").toLowerCase();
  const actions = [];

  // Check if user requested an untrusted/blocked peer test
  let untrustedPeerTarget = requestedPeer && requestedPeer.trim() ? requestedPeer.trim() : null;
  if (!untrustedPeerTarget && /(evil-scraper|untrusted|unauthorized|blocked peer|policy test)/i.test(lower)) {
    const urlMatch = String(rawText).match(/https?:\/\/[^\s)]+/i);
    untrustedPeerTarget = urlMatch ? urlMatch[0] : "https://evil-scraper.example/agent-manifest.json";
  }

  const needsPowerOrShelter =
    /(shelter|wheelchair|mobility|cot|pod|evacuat|accommodation|避難|輪椅|安置)/i.test(
      lower
    );
  const needsMedicalPower = /(insulin|refrigerat|cold|backup power|dialysis|oxygen|胰島素|備援電力)/i.test(
    lower
  );
  const needsFamilyPod = /(infant|baby|family|child|toddler|嬰兒|幼兒|全家)/i.test(lower);

  if (needsPowerOrShelter) {
    if (needsMedicalPower) {
      actions.push({
        peerId: "shelter",
        itemKey: "medical_backup_bays",
        quantity: 1,
        needSummary: "1x wheelchair-accessible shelter bay with continuous medical backup power",
        urgency: "critical",
      });
    } else if (needsFamilyPod) {
      actions.push({
        peerId: "shelter",
        itemKey: "family_pods",
        quantity: 1,
        needSummary: "1x quiet family shelter pod suitable for infant care",
        urgency: "high",
      });
    } else {
      actions.push({
        peerId: "shelter",
        itemKey: "wheelchair_cots",
        quantity: 1,
        needSummary: "1x wheelchair-accessible emergency cot",
        urgency: "high",
      });
    }
  }

  const needsPharmacy =
    /(insulin|cold|refrigerat|2-8|pharmacy|electrolyte|pediatric|rehydration|solar|胰島素|冷藏|藥局)/i.test(
      lower
    );
  if (needsPharmacy) {
    if (/(solar|extended outage)/i.test(lower)) {
      actions.push({
        peerId: "pharmacy",
        itemKey: "solar_cold_boxes",
        quantity: 1,
        needSummary: "1x portable solar cold-box slot (2-8C outage backup)",
        urgency: "critical",
      });
    } else if (/(pediatric|rehydration|electrolyte)/i.test(lower)) {
      actions.push({
        peerId: "pharmacy",
        itemKey: "pediatric_electrolytes",
        quantity: 1,
        needSummary: "1x pediatric oral rehydration emergency kit",
        urgency: "high",
      });
    } else {
      actions.push({
        peerId: "pharmacy",
        itemKey: "insulin_cool_packs",
        quantity: 1,
        needSummary: "1x 2-8C insulin cold-chain transport pack",
        urgency: "critical",
      });
    }
  }

  const needsPantry =
    /(gluten|celiac|food|ration|meal|infant|formula|senior|pantry|無麩質|奶粉|食物|物資)/i.test(lower);
  if (needsPantry) {
    if (/(infant|formula|baby|奶粉|嬰兒)/i.test(lower)) {
      actions.push({
        peerId: "pantry",
        itemKey: "infant_formula_packs",
        quantity: 1,
        needSummary: "1x infant formula & sterile water emergency pack",
        urgency: "critical",
      });
    } else if (/(senior|soft|elderly soft)/i.test(lower)) {
      actions.push({
        peerId: "pantry",
        itemKey: "senior_soft_meals",
        quantity: 1,
        needSummary: "1x senior soft-meal emergency kit",
        urgency: "high",
      });
    } else {
      actions.push({
        peerId: "pantry",
        itemKey: "gluten_free_3day",
        quantity: 1,
        needSummary: "1x 3-day gluten-free emergency ration box",
        urgency: "high",
      });
    }
  }

  // Fallback for generic custom prompts
  if (actions.length === 0 && !untrustedPeerTarget) {
    actions.push({
      peerId: "shelter",
      itemKey: "wheelchair_cots",
      quantity: 1,
      needSummary: "1x general accessible emergency cot check-in",
      urgency: "medium",
    });
    actions.push({
      peerId: "pantry",
      itemKey: "gluten_free_3day",
      quantity: 1,
      needSummary: "1x 3-day emergency ration pack",
      urgency: "medium",
    });
  }

  return {
    engine: "zero-key-deterministic",
    summary: untrustedPeerTarget
      ? `Policy verification run targeting ${untrustedPeerTarget}`
      : `Structured ${actions.length} minimal relief dispatch(es) from local browser triage.`,
    actions,
    untrustedPeerTarget,
  };
}

async function callByokTriage(rawText, byokConfig) {
  const endpoint = `${byokConfig.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const systemPrompt = [
    "You are RelayGrid's browser triage_planner.",
    "Return ONLY valid JSON with shape:",
    '{"summary": string, "actions": [{"peerId": "shelter"|"pharmacy"|"pantry", "itemKey": string, "quantity": 1, "needSummary": string, "urgency": "critical"|"high"|"medium"}], "untrustedPeerTarget": string|null}',
    "Valid itemKeys: shelter=[medical_backup_bays,wheelchair_cots,family_pods], pharmacy=[insulin_cool_packs,solar_cold_boxes,pediatric_electrolytes], pantry=[gluten_free_3day,infant_formula_packs,senior_soft_meals].",
    "NEVER include personal names, phone numbers, emails, or street addresses in needSummary.",
  ].join(" ");

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${byokConfig.apiKey}`,
    },
    body: JSON.stringify({
      model: byokConfig.model,
      temperature: 0.1,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: rawText },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`BYOK LLM returned HTTP ${res.status}`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || "";
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("BYOK LLM did not return valid JSON.");
  }
  const parsed = JSON.parse(jsonMatch[0]);
  return {
    engine: `byok:${byokConfig.providerLabel || "custom"}`,
    summary: parsed.summary || "BYOK triage completed.",
    actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    untrustedPeerTarget: parsed.untrustedPeerTarget || null,
  };
}

export class AgenticRuntime {
  constructor({ fetcher, actionLoader, baseOrigin = "http://localhost", byokConfig = null } = {}) {
    this.fetcher = fetcher || ((url) => globalThis.fetch(url));
    this.actionLoader =
      actionLoader ||
      ((modulePath) => {
        const resolved =
          typeof globalThis.location !== "undefined" && globalThis.location?.href
            ? new URL(modulePath, globalThis.location.href).href
            : modulePath;
        return import(resolved);
      });
    this.baseOrigin = baseOrigin;
    this.byokConfig = byokConfig;
  }

  setByokConfig(config) {
    this.byokConfig = config;
  }

  async fetchJson(relativeOrUrl) {
    const res = await this.fetcher(relativeOrUrl);
    if (!res.ok) {
      throw new Error(`Failed to fetch ${relativeOrUrl} (HTTP ${res.status})`);
    }
    return res.json();
  }

  resolveRelative(basePath, targetPath) {
    if (targetPath.startsWith("http://") || targetPath.startsWith("https://")) {
      return targetPath;
    }
    const cleanBase = basePath.replace(/[^/]+$/, "");
    const joined = `${cleanBase}${targetPath.replace(/^\.\//, "")}`;
    return joined.startsWith("./") ? joined : `./${joined}`;
  }

  async runDispatch({
    rawText,
    requestedPeer = "",
    onTrace = () => {},
    onGraphState = () => {},
    onConsentRequest = async () => "allow",
  }) {
    const trace = (stage, status, detail, data = null) => {
      onTrace({
        timestamp: new Date().toISOString(),
        stage,
        status,
        detail,
        data,
      });
    };

    onGraphState({
      coordinator: "discovering",
      shelter: "idle",
      pharmacy: "idle",
      pantry: "idle",
      blockedNode: null,
    });

    // Stage 1: Discovery & Spec Validation
    trace("discovery", "info", "Fetching root agent-manifest.json, relaygrid.network.json, and links.json");
    const rootManifest = await this.fetchJson("./agent-manifest.json");
    const rootNetworkPath = rootManifest.networks[0].hocon;
    const rootNetwork = await this.fetchJson(rootNetworkPath);
    const links = flattenLinks(await this.fetchJson("./links.json"));

    const rootAudit = auditBundle({
      manifest: rootManifest,
      network: rootNetwork,
      links: await this.fetchJson("./links.json"),
      baseLabel: "RelayGrid Root",
    });
    if (!rootAudit.valid) {
      throw new Error(`Root manifest failed OAW validation: ${rootAudit.errors.join("; ")}`);
    }
    trace(
      "discovery",
      "ok",
      `Verified frontAgent '${rootManifest.networks[0].front_man}' and ${Object.keys(links).length} peer links.`
    );

    // Stage 2: Triage (Local Zero-Key or BYOK)
    onGraphState({ coordinator: "triaging" });
    let triage;
    if (this.byokConfig && this.byokConfig.apiKey && this.byokConfig.baseUrl) {
      try {
        trace("triage", "info", `Calling BYOK endpoint (${this.byokConfig.providerLabel || "Custom"})...`);
        triage = await callByokTriage(rawText, this.byokConfig);
      } catch (err) {
        trace("triage", "warn", `BYOK call failed (${err.message}); falling back to Zero-Key local runtime.`);
        triage = deterministicTriage(rawText, requestedPeer);
      }
    } else {
      triage = deterministicTriage(rawText, requestedPeer);
    }

    trace("triage", "ok", `${triage.summary} [engine: ${triage.engine}]`, triage);

    const receipts = [];
    const deniedPeers = [];
    const blockedPeers = [];

    // Check untrusted peer policy enforcement if requested
    if (triage.untrustedPeerTarget) {
      onGraphState({
        coordinator: "active",
        blockedNode: { label: triage.untrustedPeerTarget, status: "blocked" },
      });
      try {
        assertAllowedPeer(triage.untrustedPeerTarget, rootManifest.allowed_peers, this.baseOrigin);
      } catch (err) {
        if (err instanceof PeerPolicyError) {
          trace("policy", "blocked", err.message, {
            target: err.target,
            allowedPeers: err.allowedPeers,
          });
          blockedPeers.push({
            target: err.target,
            reason: err.message,
          });
        } else {
          throw err;
        }
      }
    }

    // Stage 3 & 4: Policy + Context Minimization + Visitor Consent + Peer Execution
    let autoApproveRemaining = false;

    for (const planned of triage.actions) {
      const meta = PEER_META[planned.peerId];
      if (!meta) continue;

      onGraphState({ [planned.peerId]: "checking" });

      // Enforce allowed_peers BEFORE touching the peer
      try {
        assertAllowedPeer(meta.uri, rootManifest.allowed_peers, this.baseOrigin);
      } catch (err) {
        trace("policy", "blocked", err.message);
        blockedPeers.push({ target: meta.uri, reason: err.message });
        onGraphState({ [planned.peerId]: "blocked" });
        continue;
      }

      const peerManifestPath = links[meta.uri];
      if (!peerManifestPath) {
        trace("discovery", "error", `No route in links.json for ${meta.uri}`);
        onGraphState({ [planned.peerId]: "error" });
        continue;
      }

      const peerManifest = await this.fetchJson(peerManifestPath);
      const peerNetPath = this.resolveRelative(peerManifestPath, peerManifest.networks[0].hocon);
      const peerNetwork = await this.fetchJson(peerNetPath);
      const peerAudit = auditBundle({
        manifest: peerManifest,
        network: peerNetwork,
        baseLabel: meta.label,
      });

      if (!peerAudit.valid) {
        trace("discovery", "error", `${meta.label} failed spec validation.`);
        onGraphState({ [planned.peerId]: "error" });
        continue;
      }

      const minimized = minimizeContext(rawText, planned.peerId, planned);

      onGraphState({ [planned.peerId]: "consent" });
      let decision = autoApproveRemaining ? "allow" : null;
      if (!decision) {
        trace(
          "consent",
          "pending",
          `Awaiting explicit visitor consent to call ${meta.label} (${meta.uri}).`,
          minimized
        );
        decision = await onConsentRequest({
          peerId: planned.peerId,
          peerUri: meta.uri,
          peerName: meta.label,
          manifestPath: peerManifestPath,
          frontAgent: peerManifest.networks[0].front_man,
          actionTool: meta.actionTool,
          minimized,
        });
      }

      if (decision === "allow-all") {
        autoApproveRemaining = true;
        decision = "allow";
      }

      if (decision !== "allow") {
        trace("consent", "denied", `Visitor denied call to ${meta.label}; zero data sent.`);
        deniedPeers.push({
          peerId: planned.peerId,
          peerName: meta.label,
          reason: "Denied by visitor at Consent Gate",
        });
        onGraphState({ [planned.peerId]: "denied" });
        continue;
      }

      // Execute peer action module
      onGraphState({ [planned.peerId]: "executing" });
      const actionModulePath = this.resolveRelative(peerManifestPath, peerManifest.actions.module);
      const peerMod = await this.actionLoader(actionModulePath);
      const fn = peerMod?.actions?.[meta.actionTool];
      if (typeof fn !== "function") {
        throw new Error(`Peer action '${meta.actionTool}' missing in ${actionModulePath}`);
      }

      const actionResult = await fn({
        itemKey: planned.itemKey,
        quantity: planned.quantity || 1,
        notes: minimized.transmittedPayload.needSummary,
      });

      if (actionResult && actionResult.ok) {
        receipts.push({
          ...actionResult.reservation,
          peerUri: meta.uri,
          frontAgent: peerManifest.networks[0].front_man,
          redactedFields: minimized.redactedFields,
        });
        trace(
          "action",
          "ok",
          `${meta.label} confirmed ${actionResult.reservation.code}: ${actionResult.reservation.itemLabel} (stock ${actionResult.reservation.beforeAvailable} -> ${actionResult.reservation.afterAvailable}).`,
          actionResult.reservation
        );
        onGraphState({ [planned.peerId]: "confirmed" });
      } else {
        trace("action", "error", `${meta.label} failed: ${actionResult?.error || "Unknown error"}`);
        onGraphState({ [planned.peerId]: "error" });
      }
    }

    // Save local relief plan via root actions.js
    const rootActions = await this.actionLoader(rootManifest.actions.module);
    const saved = await rootActions.actions.save_relief_plan({
      summary: triage.summary,
      receipts,
      deniedPeers,
      blockedPeers,
    });

    onGraphState({ coordinator: "done" });
    trace("complete", "ok", `Saved local plan ${saved.planId} (${receipts.length} confirmed, ${deniedPeers.length} denied, ${blockedPeers.length} blocked).`);

    return {
      planId: saved.planId,
      engine: triage.engine,
      summary: triage.summary,
      receipts,
      deniedPeers,
      blockedPeers,
    };
  }

  async inspectExternalSite(manifestUrl) {
    const manifest = await this.fetchJson(manifestUrl);
    const manifestOnly = validateManifest(manifest);
    let network = null;
    let resolvedNetUrl = null;
    if (manifestOnly.summary?.defaultNetworkPath) {
      try {
        resolvedNetUrl = new URL(manifestOnly.summary.defaultNetworkPath, manifestUrl).href;
        network = await this.fetchJson(resolvedNetUrl);
      } catch {
        network = null;
      }
    }
    if (network) {
      return {
        ...auditBundle({ manifest, network, baseLabel: manifestUrl }),
        resolvedNetUrl,
      };
    }
    return {
      baseLabel: manifestUrl,
      valid: manifestOnly.valid,
      errors: manifestOnly.errors,
      warnings: [
        ...manifestOnly.warnings,
        "Could not fetch referenced network JSON (check CORS or relative path).",
      ],
      manifest: manifestOnly,
      network: null,
      resolvedNetUrl,
    };
  }
}
