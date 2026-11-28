const STORAGE_KEY = "relaygrid_peer_store_v1";
const CHANNEL_NAME = "relaygrid-peers";

const PEER_PREFIX = {
  shelter: "SHL",
  pharmacy: "PHM",
  pantry: "PNT",
};

function createInitialState() {
  const now = new Date().toISOString();
  return {
    version: 1,
    updatedAt: now,
    nextSeq: 101,
    peers: {
      shelter: {
        id: "shelter",
        name: "Harbor Civic Shelter",
        address: "Pier 4 Civic Hall, East Accessible Entrance",
        hours: "24/7 Emergency Activation",
        inventory: {
          medical_backup_bays: {
            label: "Medical Backup-Power Bays",
            available: 6,
            total: 12,
            unit: "bays",
          },
          wheelchair_cots: {
            label: "Wheelchair-Accessible Cots",
            available: 14,
            total: 24,
            unit: "cots",
          },
          family_pods: {
            label: "Quiet Family Shelter Pods",
            available: 8,
            total: 16,
            unit: "pods",
          },
        },
        reservations: [],
      },
      pharmacy: {
        id: "pharmacy",
        name: "Civic Cold-Chain Pharmacy",
        address: "18 Market Arcade, Solar-Backup Cold Zone",
        hours: "07:00-23:00 Emergency Pickup",
        inventory: {
          insulin_cool_packs: {
            label: "Insulin Cold-Chain Packs (2-8C)",
            available: 9,
            total: 15,
            unit: "kits",
          },
          solar_cold_boxes: {
            label: "Portable Solar Cold-Box Slots",
            available: 5,
            total: 10,
            unit: "slots",
          },
          pediatric_electrolytes: {
            label: "Pediatric Rehydration Kits",
            available: 18,
            total: 30,
            unit: "kits",
          },
        },
        reservations: [],
      },
      pantry: {
        id: "pantry",
        name: "GreenMarket Relief Pantry",
        address: "220 Station Plaza, Loading Dock B",
        hours: "08:00-22:00 Mutual-Aid Window",
        inventory: {
          gluten_free_3day: {
            label: "3-Day Gluten-Free Ration Boxes",
            available: 11,
            total: 20,
            unit: "boxes",
          },
          infant_formula_packs: {
            label: "Infant Formula & Sterile Water Packs",
            available: 7,
            total: 14,
            unit: "packs",
          },
          senior_soft_meals: {
            label: "Senior Soft-Meal Emergency Kits",
            available: 13,
            total: 20,
            unit: "kits",
          },
        },
        reservations: [],
      },
    },
    savedPlans: [],
  };
}

let memoryState = createInitialState();

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function hasLocalStorage() {
  try {
    return typeof globalThis.localStorage !== "undefined";
  } catch {
    return false;
  }
}

function broadcastState(state) {
  try {
    if (typeof globalThis.BroadcastChannel !== "undefined") {
      const ch = new globalThis.BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "store-updated", state });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts
  }
}

export function getPeerStoreState() {
  if (hasLocalStorage()) {
    try {
      const raw = globalThis.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.peers && parsed.peers.shelter) {
          memoryState = parsed;
          return clone(parsed);
        }
      }
      const initial = createInitialState();
      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      memoryState = initial;
      return clone(initial);
    } catch {
      return clone(memoryState);
    }
  }
  return clone(memoryState);
}

function writePeerStoreState(nextState) {
  nextState.updatedAt = new Date().toISOString();
  memoryState = clone(nextState);
  if (hasLocalStorage()) {
    try {
      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
    } catch {
      // Ignore storage quota errors
    }
  }
  broadcastState(memoryState);
  return clone(memoryState);
}

export function resetPeerStore() {
  const fresh = createInitialState();
  return writePeerStoreState(fresh);
}

export function getPeerInventory(peerId) {
  const state = getPeerStoreState();
  const peer = state.peers[peerId];
  if (!peer) {
    throw new Error(`Unknown peer: ${peerId}`);
  }
  return clone(peer);
}

export function reservePeerItem(peerId, itemKey, quantity = 1, notes = "") {
  const qty = Number(quantity) > 0 ? Math.floor(Number(quantity)) : 1;
  const state = getPeerStoreState();
  const peer = state.peers[peerId];
  if (!peer) {
    return { ok: false, error: `Unknown peer: ${peerId}` };
  }
  const item = peer.inventory[itemKey];
  if (!item) {
    return { ok: false, error: `Unknown item '${itemKey}' at ${peer.name}` };
  }
  if (item.available < qty) {
    return {
      ok: false,
      error: `Insufficient ${item.label}: requested ${qty}, available ${item.available}`,
    };
  }

  const beforeAvailable = item.available;
  item.available -= qty;
  const seq = state.nextSeq++;
  const prefix = PEER_PREFIX[peerId] || "REL";
  const code = `${prefix}-${seq}`;

  const reservation = {
    code,
    peerId,
    peerName: peer.name,
    address: peer.address,
    hours: peer.hours,
    itemKey,
    itemLabel: item.label,
    quantity: qty,
    unit: item.unit,
    beforeAvailable,
    afterAvailable: item.available,
    notes: String(notes || "").slice(0, 140),
    createdAt: new Date().toISOString(),
  };

  peer.reservations.unshift(reservation);
  writePeerStoreState(state);

  return {
    ok: true,
    reservation,
    peer: clone(peer),
  };
}

export function releasePeerReservation(peerId, code) {
  const state = getPeerStoreState();
  const peer = state.peers[peerId];
  if (!peer) {
    return { ok: false, error: `Unknown peer: ${peerId}` };
  }
  const idx = peer.reservations.findIndex((r) => r.code === code);
  if (idx === -1) {
    return { ok: false, error: `Reservation ${code} not found` };
  }
  const [removed] = peer.reservations.splice(idx, 1);
  const item = peer.inventory[removed.itemKey];
  if (item) {
    item.available = Math.min(item.total, item.available + removed.quantity);
  }
  writePeerStoreState(state);
  return { ok: true, released: removed, peer: clone(peer) };
}

export function saveReliefPlan(plan) {
  const state = getPeerStoreState();
  const entry = {
    planId: `PLAN-${state.nextSeq++}`,
    createdAt: new Date().toISOString(),
    summary: String(plan.summary || "Community Relief Plan"),
    receipts: Array.isArray(plan.receipts) ? plan.receipts : [],
    deniedPeers: Array.isArray(plan.deniedPeers) ? plan.deniedPeers : [],
    blockedPeers: Array.isArray(plan.blockedPeers) ? plan.blockedPeers : [],
  };
  state.savedPlans.unshift(entry);
  state.savedPlans = state.savedPlans.slice(0, 15);
  writePeerStoreState(state);
  return entry;
}

export function listSavedPlans() {
  return clone(getPeerStoreState().savedPlans || []);
}

export function subscribePeerStore(callback) {
  let channel = null;
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY) {
      callback(getPeerStoreState());
    }
  };

  try {
    if (typeof globalThis.BroadcastChannel !== "undefined") {
      channel = new globalThis.BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data && event.data.type === "store-updated") {
          callback(event.data.state || getPeerStoreState());
        }
      };
    }
  } catch {
    // Ignore BroadcastChannel errors
  }

  if (typeof globalThis.addEventListener === "function") {
    globalThis.addEventListener("storage", onStorage);
  }

  return () => {
    if (channel) {
      channel.close();
    }
    if (typeof globalThis.removeEventListener === "function") {
      globalThis.removeEventListener("storage", onStorage);
    }
  };
}
