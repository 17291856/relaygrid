# Devpost Submission Copy (English — Ready to Paste)

## Project Name
`RelayGrid`

## Elevator Pitch / Tagline (max 200 chars)
`Decentralized Open Agentic Web hub for emergency mutual-aid: browser-side triage, explicit visitor consent, PII redaction, 3 standalone peer sites, Mozilla Otari BYOK, and oaw-check spec validator.`

---

## Inspiration
During typhoons, earthquakes, or grid outages, families have overlapping urgent needs—accessible backup-power shelter, 2–8°C insulin cold-chain storage, and allergen-safe food or infant formula. Centralized portals go down or force families to hand sensitive medical histories and home addresses to strangers.

The **Open Agentic Web** changes that model: each civic shelter, community pharmacy, and mutual-aid pantry can publish a lightweight, browser-executable `agent-manifest.json` and `.network.json` on static hosting, while the family's browser remains the private coordinator.

---

## What it does
**RelayGrid** is a decentralized Open Agentic Web coordinator and reusable conformance toolkit:

1. **Browser-Executed Multi-Agent Hub (`agent-manifest.json` + `relaygrid.network.json`)**:
   - Evaluates a family's emergency request locally inside the browser—either with **Zero-Key Deterministic Triage** (works out of the box for judges) or **BYOK via Mozilla Otari / OpenAI / Gemini**.
2. **3 Standalone, Interoperable Peer Micro-Sites (`peers/shelter`, `peers/pharmacy`, `peers/pantry`)**:
   - **Harbor Civic Shelter (`peer://shelter`)**
   - **Civic Cold-Chain Pharmacy (`peer://pharmacy`)**
   - **GreenMarket Relief Pantry (`peer://pantry`)**
   - Each peer publishes its own `agent-manifest.json`, `.network.json`, `actions.js`, and live status web page synced across tabs via `BroadcastChannel` + `localStorage`.
3. **Explicit Visitor Consent Gate & Context Minimization**:
   - Before any peer call runs, RelayGrid enforces `allowed_peers` (`assertAllowedPeer`), strips personal names, phone numbers, emails, and street addresses (`minimizeContext`), and pauses for explicit user approval (`Approve Call`, `Approve All Remaining`, or `Deny`).
4. **Policy Enforcement Demo**:
   - Attempting to route to an unlisted third-party site (`https://evil-scraper.example/agent-manifest.json`) triggers `PeerPolicyError` and blocks execution before any consent card or data leaves the browser.
5. **Reusable Community Tool — `oaw-check` Spec Validator & WebMCP Bridge**:
   - Available both in-browser (including external CORS manifest URL inspection) and via CLI (`node tools/oaw-check.mjs .`), plus `navigator.modelContext` WebMCP tool registration.

---

## How we built it
- **100% Static ES Modules, Zero Dependencies**: Built with pure HTML, CSS, SVG, and modular JavaScript (`src/engine.js`, `src/validator.js`, `src/peerStore.js`, `src/webmcp.js`, `src/main.js`) so it runs offline, via `npm start`, or directly on GitHub Pages.
- **Strict Worldwide Agentic Web MVP Spec Conformance**:
  - Root and peer `agent-manifest.json` files referencing `schemas/agent-manifest.schema.json`.
  - `.network.json` graphs with `commondefs`, `front_man` entry points, and JSON Schema `tools`.
  - `links.json` symbolic peer routing and `/.well-known/nsdeploy/manifest.json` discovery metadata.
  - `actions.js` modules bridging agent tool calls to live DOM/store state.
- **Automated Verification**: Tested with Node's built-in test runner (`npm test` — 11 passing tests covering spec validation, `allowed_peers` blocking, PII redaction, consent deny/allow state guarantees, and multi-peer scenarios) and `npm run validate`.

---

## Challenges we ran into
- Balancing zero-setup accessibility for judges (working instantaneously with zero API keys) with real **BYOK / Mozilla Otari** model routing from the browser.
- Keeping cross-tab synchronization deterministic so judges can open a standalone peer site (`/peers/shelter/index.html`) in a second tab and watch inventory decrement live when they click **Approve Call** in the main hub.

---

## Accomplishments that we're proud of
- Zero-dependency architecture: **every peer is a real, inspectable Open Agentic Website** with its own manifest, network JSON, actions module, and standalone UI.
- Built-in **Consent Diff UI** that visibly contrasts the minimal JSON sent to a peer against the private personal fields redacted in-browser.
- Shipped **`oaw-check`** as a reusable validator tool for the broader Open Agentic Web community.

---

## What we learned
- Modeling multi-agent interoperability around **minimal-context `frontAgent` boundaries** and explicit browser consent turns privacy from an afterthought into a visible, auditable UX primitive.

---

## What's next for RelayGrid
- Connecting live municipal shelter feeds and real-time OpenAPI/MCP pharmacy endpoints alongside our CORS-friendly static fallback.
- Publishing `oaw-check` as a standalone GitHub Action so any developer deploying an Open Agentic Website can validate `agent-manifest.json` and `.network.json` on every push.

---

## Built With
`javascript` `html5` `css3` `svg` `open-agentic-web` `webmcp` `mozilla-otari` `json-schema`
