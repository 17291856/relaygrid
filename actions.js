import {
  listSavedPlans,
  resetPeerStore,
  saveReliefPlan,
} from "./src/peerStore.js";

/**
 * JSON Schema metadata for RelayGrid's root site actions.
 */
export const toolSchemas = {
  save_relief_plan: {
    description: "Save a finalized community relief plan locally in the visitor's browser store.",
    parameters: {
      type: "object",
      properties: {
        summary: { type: "string" },
        receipts: { type: "array" },
        deniedPeers: { type: "array" }
      },
      required: ["summary", "receipts"]
    }
  },
  list_saved_plans: {
    description: "List previously saved relief plans stored locally on this device.",
    parameters: {
      type: "object",
      properties: {}
    }
  },
  reset_demo_inventory: {
    description: "Reset all local peer inventories and saved plans back to clean demo defaults.",
    parameters: {
      type: "object",
      properties: {}
    }
  }
};

/**
 * Root Open Agentic Web actions exported for browser runtime execution.
 */
export const actions = {
  async save_relief_plan(params = {}) {
    const saved = saveReliefPlan({
      summary: params.summary || "Community Relief Dispatch Plan",
      receipts: Array.isArray(params.receipts) ? params.receipts : [],
      deniedPeers: Array.isArray(params.deniedPeers) ? params.deniedPeers : [],
      blockedPeers: Array.isArray(params.blockedPeers) ? params.blockedPeers : [],
    });
    return {
      ok: true,
      planId: saved.planId,
      createdAt: saved.createdAt,
      receiptCount: saved.receipts.length,
    };
  },

  async list_saved_plans() {
    return {
      ok: true,
      plans: listSavedPlans(),
    };
  },

  async reset_demo_inventory() {
    const state = resetPeerStore();
    return {
      ok: true,
      resetAt: state.updatedAt,
      peers: state.peers,
    };
  },
};
