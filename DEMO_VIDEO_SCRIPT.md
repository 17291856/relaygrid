# Demo Video Script — RelayGrid (Target: 1:45 — Strictly Under 2 Minutes!)

> **Official Rule Reminder:** Devpost submission video **must be under 2 minutes** (YouTube Public or Unlisted), show RelayGrid running in a web browser, and include you explaining the project (voiceover or captions).

---

### 0:00 – 0:18 | Hook & Problem (18s)
**On screen:** Show `RelayGrid` main workbench (`http://127.0.0.1:5179/` or your GitHub Pages URL).
**Narration:**
> "Hi! This is **RelayGrid** — a decentralized Open Agentic Web hub for community emergency mutual-aid. During a typhoon power outage, a family needs backup power for insulin, an accessible shelter, and safe food — without handing private medical history or home addresses to strangers."

---

### 0:18 – 0:42 | Architecture & Standalone Peers (24s)
**On screen:** Click the **Live Peers (3)** tab on the right, open **Harbor Shelter (`Open Site ↗`)** in a second tab briefly, and click `agent-manifest.json` to show the spec files.
**Narration:**
> "RelayGrid runs 100% in the browser with zero backend. Every responder — Harbor Shelter, Civic Pharmacy, and GreenMarket Pantry — is a standalone Open Agentic Website with its own `agent-manifest.json`, `.network.json`, and `actions.js`, wired together via `links.json` and `.well-known/nsdeploy`."

---

### 0:42 – 1:18 | Live Dispatch, PII Redaction & Visitor Consent Gate (36s)
**On screen:** Return to main tab. Click **Typhoon Power Outage** (notice Elena Lin's phone number and street address in the local text box), then click **Run Agentic Dispatch**.
Pause when the amber **Visitor Consent Gate** appears! Point cursor at **Minimal Payload Sent** vs **Private Context Kept Local (Redacted)**. Click **Approve Call** once, then **Approve All Remaining**.
**Narration:**
> "Let's run the Typhoon Outage scenario. Notice the local text contains a caller name, phone number, and street address. RelayGrid triages locally — supporting Zero-Key mode or BYOK with **Mozilla Otari** — then pauses at the Visitor Consent Gate. On the right, phone number, name, and address are redacted locally; only the minimal structured need is sent. I approve the peer calls, and Harbor Shelter, Civic Pharmacy, and GreenMarket Pantry immediately return anonymous check-in codes (`SHL-101`, `PHM-102`, `PNT-103`)."

---

### 1:18 – 1:35 | Policy Guard & Spec Validator (`oaw-check`) (17s)
**On screen:** Click **Blocked Untrusted Peer Test** -> **Run Agentic Dispatch** (shows red `BLOCKED` node on the SVG graph). Then click the **Spec Validator & Trace** tab and click **Audit RelayGrid + 3 Peers** (shows all 4 green `PASS` badges).
**Narration:**
> "If an unlisted external URL is requested, `assertAllowedPeer` blocks it before any consent or data leaves the browser. And in the third tab, our reusable **`oaw-check`** validator audits every manifest and network against the Open Agentic Web MVP spec."

---

### 1:35 – 1:45 | Wrap-Up (10s)
**On screen:** Show the **Relief Plan** tab with the 3 confirmed codes.
**Narration:**
> "Zero dependencies, MIT-licensed, and ready to deploy on static hosting. Thanks for watching RelayGrid!"
