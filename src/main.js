import { actions as rootActions } from "../actions.js";
import { AgenticRuntime } from "./engine.js";
import { getPeerStoreState, subscribePeerStore } from "./peerStore.js";
import { auditBundle, flattenLinks } from "./validator.js";
import { registerWebMcpTools } from "./webmcp.js";

const SCENARIOS = {
  typhoon: {
    text: "Typhoon power outage! Caller Elena Lin (phone 0912-345-678, address 42 Harbor Road). My 72-year-old mother uses a wheelchair and needs a shelter bay with backup power, 2-8C insulin cold-chain storage, and a 3-day gluten-free food ration.",
    peerOverride: "",
  },
  earthquake: {
    text: "Earthquake evacuation for family with 6-month baby. Need a quiet family shelter pod and an infant formula & sterile water pack.",
    peerOverride: "",
  },
  blocked: {
    text: "Check emergency aid availability using an unverified third-party directory.",
    peerOverride: "https://evil-scraper.example/agent-manifest.json",
  },
};

const BYOK_PRESETS = {
  "zero-key": { label: "Zero-Key Local Runtime", baseUrl: "", model: "" },
  otari: {
    label: "Mozilla Otari",
    baseUrl: "http://localhost:8080/v1",
    model: "otari/default",
  },
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  gemini: {
    label: "Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  custom: { label: "Custom BYOK", baseUrl: "", model: "" },
};

const BYOK_STORAGE_KEY = "relaygrid_byok_session_v1";

function loadByokSession() {
  try {
    const raw = sessionStorage.getItem(BYOK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveByokSession(cfg) {
  try {
    if (!cfg || !cfg.apiKey) {
      sessionStorage.removeItem(BYOK_STORAGE_KEY);
    } else {
      sessionStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch {
    // Ignore storage errors
  }
}

const runtime = new AgenticRuntime({
  baseOrigin: window.location.origin,
  byokConfig: loadByokSession(),
});

// Elements
const runtimePill = document.getElementById("runtime-pill");
const webmcpPill = document.getElementById("webmcp-pill");
const requestInput = document.getElementById("request-input");
const untrustedInput = document.getElementById("untrusted-peer-input");
const dispatchForm = document.getElementById("dispatch-form");
const runBtn = document.getElementById("run-dispatch-btn");
const resetBtn = document.getElementById("reset-demo-btn");

const consentEmpty = document.getElementById("consent-empty");
const consentCard = document.getElementById("consent-card");
const consentPeerName = document.getElementById("consent-peer-name");
const consentPeerMeta = document.getElementById("consent-peer-meta");
const consentPayloadPre = document.getElementById("consent-payload-pre");
const consentRedactedList = document.getElementById("consent-redacted-list");
const consentApproveBtn = document.getElementById("consent-approve-btn");
const consentApproveAllBtn = document.getElementById("consent-approve-all-btn");
const consentDenyBtn = document.getElementById("consent-deny-btn");

const planOutput = document.getElementById("plan-output");
const copyPlanBtn = document.getElementById("copy-plan-btn");
const printPlanBtn = document.getElementById("print-plan-btn");
const peersLiveList = document.getElementById("peers-live-list");
const traceList = document.getElementById("trace-list");
const auditResults = document.getElementById("audit-results");
const auditAllBtn = document.getElementById("audit-all-btn");
const auditExternalBtn = document.getElementById("audit-external-btn");
const externalUrlInput = document.getElementById("external-manifest-url");

const byokDialog = document.getElementById("byok-dialog");
const openByokBtn = document.getElementById("open-byok-btn");
const closeByokBtn = document.getElementById("close-byok-btn");
const byokPreset = document.getElementById("byok-preset");
const byokBaseUrl = document.getElementById("byok-baseurl");
const byokModel = document.getElementById("byok-model");
const byokApiKey = document.getElementById("byok-apikey");
const clearByokBtn = document.getElementById("clear-byok-btn");
const byokForm = document.getElementById("byok-form");

let lastPlanChecklistText = "";
let pendingConsentResolve = null;

function updateRuntimeBadge() {
  const cfg = runtime.byokConfig;
  if (cfg && cfg.apiKey && cfg.baseUrl) {
    runtimePill.textContent = `BYOK: ${cfg.providerLabel || "Custom"} (${cfg.model})`;
  } else {
    runtimePill.textContent = "Zero-Key Local Runtime";
  }
}

function initWebMcp() {
  const status = registerWebMcpTools();
  webmcpPill.textContent = status.supported
    ? `WebMCP Active (${status.registeredTools.length} tools)`
    : `WebMCP Ready (${status.registeredTools.length} tools · Fallback)`;
}

function updateGraphState(patch) {
  const mapNode = (nodeId, statusElId, edgeId, state) => {
    if (!state) return;
    const g = document.getElementById(nodeId);
    const rect = g?.querySelector("rect");
    const statusEl = document.getElementById(statusElId);
    const edge = document.getElementById(edgeId);
    if (!rect || !statusEl) return;

    rect.classList.remove("state-confirmed", "state-consent", "state-denied", "state-blocked");
    if (edge) {
      edge.classList.remove("edge-active", "edge-confirmed", "edge-blocked", "edge-idle");
      edge.setAttribute("marker-end", "url(#arrow-idle)");
    }

    const labels = {
      idle: "Idle",
      checking: "Checking Policy…",
      consent: "Awaiting Consent",
      executing: "Running Action…",
      confirmed: "Confirmed",
      denied: "Denied by User",
      blocked: "Blocked by Policy",
      error: "Error",
    };
    statusEl.textContent = labels[state] || state;

    if (state === "confirmed") {
      rect.classList.add("state-confirmed");
      if (edge) {
        edge.classList.add("edge-confirmed");
        edge.setAttribute("marker-end", "url(#arrow-active)");
      }
    } else if (state === "consent" || state === "checking" || state === "executing") {
      rect.classList.add("state-consent");
      if (edge) {
        edge.classList.add("edge-active");
        edge.setAttribute("marker-end", "url(#arrow-active)");
      }
    } else if (state === "denied" || state === "blocked" || state === "error") {
      rect.classList.add("state-blocked");
      if (edge) {
        edge.classList.add("edge-blocked");
        edge.setAttribute("marker-end", "url(#arrow-blocked)");
      }
    } else if (edge) {
      edge.classList.add("edge-idle");
    }
  };

  if (patch.coordinator) {
    const coordText = document.getElementById("svg-coord-status");
    const browserEdge = document.getElementById("edge-browser-coord");
    if (coordText) {
      const coordLabels = {
        discovering: "Discovering manifests…",
        triaging: "Triaging locally…",
        active: "Coordinating peers",
        done: "Plan saved locally",
      };
      coordText.textContent = coordLabels[patch.coordinator] || patch.coordinator;
    }
    if (browserEdge) {
      browserEdge.classList.toggle("edge-active", patch.coordinator !== "done");
      browserEdge.classList.toggle("edge-confirmed", patch.coordinator === "done");
    }
  }

  mapNode("node-shelter", "svg-shelter-status", "edge-coord-shelter", patch.shelter);
  mapNode("node-pharmacy", "svg-pharmacy-status", "edge-coord-pharmacy", patch.pharmacy);
  mapNode("node-pantry", "svg-pantry-status", "edge-coord-pantry", patch.pantry);

  if ("blockedNode" in patch) {
    const blockedBox = document.querySelector("#node-blocked rect");
    const blockedTitle = document.getElementById("svg-blocked-title");
    const blockedStatus = document.getElementById("svg-blocked-status");
    if (patch.blockedNode) {
      blockedBox?.classList.add("state-blocked");
      if (blockedTitle) blockedTitle.textContent = "BLOCKED Untrusted Peer";
      if (blockedStatus) blockedStatus.textContent = patch.blockedNode.label.slice(0, 34);
    } else {
      blockedBox?.classList.remove("state-blocked");
      if (blockedTitle) blockedTitle.textContent = "allowed_peers Guard";
      if (blockedStatus) blockedStatus.textContent = "Monitoring external refs";
    }
  }
}

function appendTrace(entry) {
  const li = document.createElement("li");
  li.innerHTML = `<span class="trace-stage">[${entry.stage}:${entry.status}]</span> ${escapeHtml(entry.detail)}`;
  traceList.appendChild(li);
  traceList.scrollTop = traceList.scrollHeight;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function askVisitorConsent(payload) {
  consentEmpty.hidden = true;
  consentCard.hidden = false;
  consentPeerName.textContent = `${payload.peerName} (${payload.peerUri})`;
  consentPeerMeta.textContent = `frontAgent: ${payload.frontAgent} · action: ${payload.actionTool}`;
  consentPayloadPre.textContent = JSON.stringify(payload.minimized.transmittedPayload, null, 2);

  consentRedactedList.innerHTML = "";
  for (const field of payload.minimized.redactedFields) {
    const li = document.createElement("li");
    li.textContent = field;
    consentRedactedList.appendChild(li);
  }

  return new Promise((resolve) => {
    pendingConsentResolve = resolve;
    consentApproveBtn.focus();
  });
}

function finishConsentDecision(decision) {
  if (!pendingConsentResolve) return;
  const resolve = pendingConsentResolve;
  pendingConsentResolve = null;
  consentCard.hidden = true;
  consentEmpty.hidden = false;
  resolve(decision);
}

consentApproveBtn.addEventListener("click", () => finishConsentDecision("allow"));
consentApproveAllBtn.addEventListener("click", () => finishConsentDecision("allow-all"));
consentDenyBtn.addEventListener("click", () => finishConsentDecision("deny"));

function renderPlanResult(result) {
  const lines = [`RelayGrid Emergency Relief Plan (${result.planId})`, `Engine: ${result.engine}`, ""];
  planOutput.innerHTML = "";

  const header = document.createElement("div");
  header.className = "small";
  header.innerHTML = `<strong>${escapeHtml(result.planId)}</strong> · ${escapeHtml(result.summary)}`;
  planOutput.appendChild(header);

  for (const r of result.receipts) {
    const card = document.createElement("article");
    card.className = "receipt-card";
    card.innerHTML = `
      <div class="receipt-head">
        <strong>${escapeHtml(r.peerName)}</strong>
        <span class="code-chip">${escapeHtml(r.code)}</span>
      </div>
      <div class="small">${escapeHtml(r.itemLabel)} × ${r.quantity} · Stock ${r.beforeAvailable} → ${r.afterAvailable}</div>
      <div class="small muted">${escapeHtml(r.address)} · ${escapeHtml(r.hours)}</div>
    `;
    planOutput.appendChild(card);
    lines.push(`[CONFIRMED ${r.code}] ${r.peerName}: ${r.itemLabel} (${r.address})`);
  }

  for (const d of result.deniedPeers) {
    const card = document.createElement("article");
    card.className = "receipt-card denied";
    card.innerHTML = `
      <div class="receipt-head"><strong>${escapeHtml(d.peerName)}</strong><span class="small">DENIED</span></div>
      <div class="small">${escapeHtml(d.reason)} — No data sent.</div>
    `;
    planOutput.appendChild(card);
    lines.push(`[DENIED] ${d.peerName}: ${d.reason}`);
  }

  for (const b of result.blockedPeers) {
    const card = document.createElement("article");
    card.className = "receipt-card blocked";
    card.innerHTML = `
      <div class="receipt-head"><strong>Blocked Untrusted Peer</strong><span class="small">POLICY GUARD</span></div>
      <div class="small">${escapeHtml(b.reason)}</div>
    `;
    planOutput.appendChild(card);
    lines.push(`[POLICY BLOCKED] ${b.reason}`);
  }

  if (!result.receipts.length && !result.deniedPeers.length && !result.blockedPeers.length) {
    planOutput.innerHTML += `<p class="muted small">No actions executed.</p>`;
  }

  lastPlanChecklistText = lines.join("\n");
}

function renderPeersLive() {
  const state = getPeerStoreState();
  peersLiveList.innerHTML = "";
  const mapFiles = {
    shelter: "shelter.network.json",
    pharmacy: "pharmacy.network.json",
    pantry: "pantry.network.json",
  };
  for (const [peerId, peer] of Object.entries(state.peers)) {
    const card = document.createElement("article");
    card.className = "peer-mini";
    const stockHtml = Object.values(peer.inventory)
      .map(
        (item) =>
          `<div class="stock-row"><span>${escapeHtml(item.label)}</span><strong>${item.available}/${item.total}</strong></div>`
      )
      .join("");
    card.innerHTML = `
      <div class="peer-mini-head">
        <strong>${escapeHtml(peer.name)}</strong>
        <div class="peer-mini-links">
          <a href="./peers/${peerId}/index.html" target="_blank" rel="noopener">Open Site ↗</a>
          <a href="./peers/${peerId}/agent-manifest.json" target="_blank" rel="noopener">Manifest</a>
          <a href="./peers/${peerId}/${mapFiles[peerId]}" target="_blank" rel="noopener">Network</a>
        </div>
      </div>
      ${stockHtml}
    `;
    peersLiveList.appendChild(card);
  }
}

async function runLocalAudit() {
  auditResults.innerHTML = `<span class="muted">Running Open Agentic Web conformance checks…</span>`;
  try {
    const rootManifest = await runtime.fetchJson("./agent-manifest.json");
    const rootNetwork = await runtime.fetchJson(rootManifest.networks[0].hocon);
    const linksDoc = await runtime.fetchJson("./links.json");
    const links = flattenLinks(linksDoc);
    const reports = [
      auditBundle({
        manifest: rootManifest,
        network: rootNetwork,
        links: linksDoc,
        baseLabel: "RelayGrid Root",
      }),
    ];

    for (const [uri, mPath] of Object.entries(links)) {
      const m = await runtime.fetchJson(mPath);
      const nPath = runtime.resolveRelative(mPath, m.networks[0].hocon);
      const n = await runtime.fetchJson(nPath);
      reports.push(auditBundle({ manifest: m, network: n, baseLabel: `${uri} (${m.name})` }));
    }

    auditResults.innerHTML = "";
    for (const rep of reports) {
      const div = document.createElement("div");
      div.className = `audit-item ${rep.valid ? "pass" : "fail"}`;
      div.innerHTML = `<strong>${rep.valid ? "PASS" : "FAIL"}</strong> · ${escapeHtml(rep.baseLabel)}
        ${rep.errors.length ? `<div class="small">${escapeHtml(rep.errors.join("; "))}</div>` : ""}`;
      auditResults.appendChild(div);
    }
  } catch (err) {
    auditResults.innerHTML = `<div class="audit-item fail">Audit error: ${escapeHtml(err.message)}</div>`;
  }
}

// Scenario clicks
for (const btn of document.querySelectorAll(".scenario-card")) {
  btn.addEventListener("click", () => {
    for (const other of document.querySelectorAll(".scenario-card")) {
      other.classList.remove("active");
    }
    btn.classList.add("active");
    const preset = SCENARIOS[btn.dataset.scenario];
    if (preset) {
      requestInput.value = preset.text;
      untrustedInput.value = preset.peerOverride;
    }
  });
}

// Dispatch submission
dispatchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (pendingConsentResolve) return;

  runBtn.disabled = true;
  traceList.innerHTML = "";
  try {
    const res = await runtime.runDispatch({
      rawText: requestInput.value,
      requestedPeer: untrustedInput.value,
      onTrace: appendTrace,
      onGraphState: updateGraphState,
      onConsentRequest: askVisitorConsent,
    });
    renderPlanResult(res);
    renderPeersLive();
  } catch (err) {
    appendTrace({ stage: "runtime", status: "error", detail: err.message });
  } finally {
    runBtn.disabled = false;
  }
});

// Reset demo
resetBtn.addEventListener("click", async () => {
  if (pendingConsentResolve) finishConsentDecision("deny");
  await rootActions.reset_demo_inventory();
  traceList.innerHTML = "";
  planOutput.innerHTML = `<p class="muted small">Demo inventory reset to clean defaults.</p>`;
  updateGraphState({
    coordinator: "Active · Reset",
    shelter: "idle",
    pharmacy: "idle",
    pantry: "idle",
    blockedNode: null,
  });
  renderPeersLive();
});

// Copy & Print
copyPlanBtn.addEventListener("click", async () => {
  if (!lastPlanChecklistText) return;
  try {
    await navigator.clipboard.writeText(lastPlanChecklistText);
    copyPlanBtn.textContent = "Copied!";
    setTimeout(() => (copyPlanBtn.textContent = "Copy Checklist"), 1400);
  } catch {
    // Fallback ignored
  }
});

printPlanBtn.addEventListener("click", () => window.print());

// Validator actions
auditAllBtn.addEventListener("click", runLocalAudit);
auditExternalBtn.addEventListener("click", async () => {
  const url = externalUrlInput.value.trim();
  if (!url) return;
  auditResults.innerHTML = `<span class="muted">Inspecting ${escapeHtml(url)}…</span>`;
  try {
    const rep = await runtime.inspectExternalSite(url);
    auditResults.innerHTML = `<div class="audit-item ${rep.valid ? "pass" : "fail"}">
      <strong>${rep.valid ? "PASS" : "FAIL"}</strong> · ${escapeHtml(rep.baseLabel)}
      ${rep.errors.length ? `<div>Errors: ${escapeHtml(rep.errors.join("; "))}</div>` : ""}
      ${rep.warnings.length ? `<div class="muted">Warnings: ${escapeHtml(rep.warnings.join("; "))}</div>` : ""}
    </div>`;
  } catch (err) {
    auditResults.innerHTML = `<div class="audit-item fail">Fetch/CORS failed: ${escapeHtml(err.message)}</div>`;
  }
});

// Accessible Tabs with arrow-key support
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));

function activateTab(tab) {
  for (const t of tabs) {
    const selected = t === tab;
    t.setAttribute("aria-selected", String(selected));
    t.tabIndex = selected ? 0 : -1;
  }
  for (const p of panels) {
    p.hidden = p.id !== tab.getAttribute("aria-controls");
  }
}

for (const tab of tabs) {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (e) => {
    const idx = tabs.indexOf(tab);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = tabs[(idx + 1) % tabs.length];
      activateTab(next);
      next.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
      activateTab(prev);
      prev.focus();
    }
  });
}

// BYOK Native Dialog
openByokBtn.addEventListener("click", () => {
  const cfg = runtime.byokConfig;
  if (cfg) {
    byokPreset.value = cfg.preset || "custom";
    byokBaseUrl.value = cfg.baseUrl || "";
    byokModel.value = cfg.model || "";
    byokApiKey.value = cfg.apiKey || "";
  }
  byokDialog.showModal();
});

closeByokBtn.addEventListener("click", () => byokDialog.close());

byokPreset.addEventListener("change", () => {
  const p = BYOK_PRESETS[byokPreset.value];
  if (p && byokPreset.value !== "custom") {
    byokBaseUrl.value = p.baseUrl;
    byokModel.value = p.model;
  }
});

clearByokBtn.addEventListener("click", () => {
  byokPreset.value = "zero-key";
  byokBaseUrl.value = "";
  byokModel.value = "";
  byokApiKey.value = "";
  runtime.setByokConfig(null);
  saveByokSession(null);
  updateRuntimeBadge();
  byokDialog.close();
});

byokForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const presetKey = byokPreset.value;
  if (presetKey === "zero-key" || !byokApiKey.value.trim()) {
    runtime.setByokConfig(null);
    saveByokSession(null);
  } else {
    const cfg = {
      preset: presetKey,
      providerLabel: BYOK_PRESETS[presetKey]?.label || "Custom BYOK",
      baseUrl: byokBaseUrl.value.trim(),
      model: byokModel.value.trim() || "gpt-4o-mini",
      apiKey: byokApiKey.value.trim(),
    };
    runtime.setByokConfig(cfg);
    saveByokSession(cfg);
  }
  updateRuntimeBadge();
  byokDialog.close();
});

// Initialize default scenario & state
const defaultScenario = SCENARIOS.typhoon;
requestInput.value = defaultScenario.text;
document.querySelector('[data-scenario="typhoon"]')?.classList.add("active");
updateRuntimeBadge();
initWebMcp();
renderPeersLive();
subscribePeerStore(renderPeersLive);
