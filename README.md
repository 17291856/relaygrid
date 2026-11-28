# RelayGrid

**Decentralized Open Agentic Web Hub for Community Emergency & Mutual-Aid Coordination.**

Built for the **Open Agentic Web Challenge** (Cognizant AI Lab · MIT Media Lab NANDA · Mozilla AI · AWS).

RelayGrid runs **100% inside the visitor's browser** with zero backend infrastructure and zero external npm dependencies. A family facing a typhoon power outage or earthquake evacuation describes their needs locally in the browser; RelayGrid's `frontAgent` triages the request, enforces `allowed_peers` boundaries, strips personal identifiers (names, phone numbers, emails, street addresses), pauses at an interactive **Visitor Consent Gate**, and coordinates directly with **3 standalone Open Agentic Web peer micro-sites** (`peer://shelter`, `peer://pharmacy`, `peer://pantry`).

RelayGrid also ships **`oaw-check`**, a reusable community Open Agentic Web MVP Spec Validator usable both from the CLI and inside the web app.

---

## Architecture & Spec Conformance

```text
Visitor Browser (Local State, PII & BYOK / Otari Keys never leave)
  │
  ▼  [agent-manifest.json + relaygrid.network.json]
RelayGrid frontAgent (relay_coordinator -> triage_planner -> peer_dispatcher)
  │
  ├──► assertAllowedPeer() + minimizeContext() + Visitor Consent Gate
  │
  ├──► peer://shelter  (./peers/shelter/agent-manifest.json)   -> Harbor Civic Shelter
  ├──► peer://pharmacy (./peers/pharmacy/agent-manifest.json)  -> Civic Cold-Chain Pharmacy
  ├──► peer://pantry   (./peers/pantry/agent-manifest.json)    -> GreenMarket Relief Pantry
  └──X https://evil-scraper.example/...                        -> BLOCKED by allowed_peers
```

| Open Agentic Web MVP Spec Artifact | RelayGrid Implementation |
|---|---|
| `agent-manifest.json` | Root hub + 3 independent peers (`peers/shelter/`, `peers/pharmacy/`, `peers/pantry/`) |
| `.network.json` (`commondefs` + `tools`) | `relaygrid.network.json`, `shelter.network.json`, `pharmacy.network.json`, `pantry.network.json` |
| `links.json` | `{ version: 1, networks: { relaygrid: {...} } }` symbolic peer map (`peer://shelter`, `peer://pharmacy`, `peer://pantry`) |
| `/.well-known/nsdeploy/manifest.json` | Discovery index listing root and exported peer networks |
| `actions.js` | Browser-callable ES module actions for root + each peer (with live `BroadcastChannel` sync) |
| `allowed_peers` enforcement | `assertAllowedPeer()` blocks unlisted origins before any data leaves the browser |
| Visitor Consent Gate | Interactive pause displaying minimal JSON payload vs redacted local PII fields |
| BYOK / Mozilla Otari | Supports **Mozilla Otari**, OpenAI, Gemini (OpenAI-compat), or zero-key deterministic mode |
| WebMCP (`navigator.modelContext`) | Feature-detected tool registration in `src/webmcp.js` with graceful fallback |

---

## Screenshots

| Visitor Consent Gate | Relief Plan + anonymous codes |
|---|---|
| ![Consent gate](screenshots/01-consent-gate.png) | ![Relief plan](screenshots/02-relief-plan-codes.png) |
| `allowed_peers` policy block | `oaw-check` audit PASS |
| ![Blocked peer](screenshots/03-policy-blocked.png) | ![oaw-check](screenshots/04-oaw-check-pass.png) |

## Quick Start (Zero Dependencies)

```bash
# 1. Start the CORS-enabled static server (http://127.0.0.1:5179/)
npm start

# 2. Validate all Open Agentic Web manifests, networks, and links
npm run validate

# 3. Run the 11-case automated runtime & policy test suite
npm test
```

Open `http://127.0.0.1:5179/` in any modern browser. Open `./peers/shelter/index.html`, `./peers/pharmacy/index.html`, or `./peers/pantry/index.html` in a second tab to watch live inventory and anonymous check-in codes sync via `BroadcastChannel` as RelayGrid dispatches consented actions.

---

## Reusable Community Tool: `oaw-check`

Run `node tools/oaw-check.mjs .` in any Open Agentic Web project directory (or use the **Spec Validator & Trace** tab in the web app) to audit:
- `agent-manifest.json` required fields (`name`, `networks[]` with `name` / `front_man` / `hocon`, `allowed_peers`, `actions`)
- `.network.json` `commondefs`, JSON Schema `function.parameters`, `instructions`, and dangling tool references
- `links.json` and `.well-known/nsdeploy/manifest.json` consistency
- Live external `agent-manifest.json` URLs over CORS

---

## License

MIT — see [`LICENSE`](LICENSE).
