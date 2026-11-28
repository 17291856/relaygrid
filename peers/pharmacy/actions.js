import {
  getPeerInventory,
  releasePeerReservation,
  reservePeerItem,
} from "../../src/peerStore.js";

export const toolSchemas = {
  check_cold_chain_stock: {
    description: "Check live stock of insulin cold-chain packs, solar cold-box slots, and pediatric rehydration kits.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  hold_cold_chain_kit: {
    description: "Hold an anonymous cold-chain medical kit or solar cold-box slot and generate a pickup code.",
    parameters: {
      type: "object",
      properties: {
        itemKey: {
          type: "string",
          enum: ["insulin_cool_packs", "solar_cold_boxes", "pediatric_electrolytes"],
        },
        quantity: { type: "integer", minimum: 1, maximum: 3 },
        notes: { type: "string" },
      },
      required: ["itemKey"],
    },
  },
  release_cold_chain_kit: {
    description: "Release a cold-chain hold by confirmation code.",
    parameters: {
      type: "object",
      properties: {
        code: { type: "string" },
      },
      required: ["code"],
    },
  },
};

export const actions = {
  async check_cold_chain_stock() {
    return {
      ok: true,
      peer: getPeerInventory("pharmacy"),
    };
  },

  async hold_cold_chain_kit(params = {}) {
    const itemKey = params.itemKey || "insulin_cool_packs";
    const quantity = params.quantity || 1;
    return reservePeerItem("pharmacy", itemKey, quantity, params.notes || "");
  },

  async release_cold_chain_kit(params = {}) {
    return releasePeerReservation("pharmacy", params.code);
  },
};
