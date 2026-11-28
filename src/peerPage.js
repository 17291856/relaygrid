import { getPeerInventory, subscribePeerStore } from "./peerStore.js";

/**
 * Mounts the live standalone Open Agentic Web peer status board.
 */
export function mountPeerPage({ peerId, peerUri, networkFile }) {
  const nameEl = document.getElementById("peer-name");
  const metaEl = document.getElementById("peer-meta");
  const badgeEl = document.getElementById("peer-badge");
  const netLink = document.getElementById("network-link");
  const grid = document.getElementById("inventory-grid");
  const tbody = document.getElementById("reservations-body");

  if (badgeEl) {
    badgeEl.textContent = `Standalone Open Agentic Web Peer · ${peerUri}`;
  }
  if (netLink && networkFile) {
    netLink.href = `./${networkFile}`;
    netLink.textContent = networkFile;
  }

  function render() {
    const peer = getPeerInventory(peerId);
    nameEl.textContent = peer.name;
    metaEl.textContent = `${peer.address} · ${peer.hours}`;

    grid.innerHTML = "";
    for (const [key, item] of Object.entries(peer.inventory)) {
      const pct = Math.round((item.available / item.total) * 100);
      const card = document.createElement("article");
      card.className = "card";
      card.innerHTML = `
        <div class="meta">${key}</div>
        <strong>${item.label}</strong>
        <div class="count">${item.available} / ${item.total} <span class="meta">${item.unit}</span></div>
        <div class="bar"><span style="width:${pct}%"></span></div>
      `;
      grid.appendChild(card);
    }

    tbody.innerHTML = "";
    if (!peer.reservations.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="meta">No active reservations yet. Dispatch a request from RelayGrid Hub.</td></tr>`;
      return;
    }
    for (const res of peer.reservations) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="code">${res.code}</td>
        <td>${res.itemLabel}</td>
        <td>${res.quantity}</td>
        <td>${res.notes || "—"}</td>
        <td class="meta">${new Date(res.createdAt).toLocaleTimeString()}</td>
      `;
      tbody.appendChild(tr);
    }
  }

  render();
  subscribePeerStore(render);
}
