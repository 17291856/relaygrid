import {
  getPeerInventory,
  releasePeerReservation,
  reservePeerItem,
} from "../../src/peerStore.js";

export const toolSchemas = {
  check_pantry_packs: {
    description: "Check available gluten-free boxes, infant formula packs, and senior soft-meal kits.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  reserve_relief_pack: {
    description: "Reserve an anonymous dietary or infant relief pack and generate a pickup code.",
    parameters: {
      type: "object",
      properties: {
        itemKey: {
          type: "string",
          enum: ["gluten_free_3day", "infant_formula_packs", "senior_soft_meals"],
        },
        quantity: { type: "integer", minimum: 1, maximum: 3 },
        notes: { type: "string" },
      },
      required: ["itemKey"],
    },
  },
  release_relief_pack: {
    description: "Release a reserved pantry pack by confirmation code.",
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
  async check_pantry_packs() {
    return {
      ok: true,
      peer: getPeerInventory("pantry"),
    };
  },

  async reserve_relief_pack(params = {}) {
    const itemKey = params.itemKey || "gluten_free_3day";
    const quantity = params.quantity || 1;
    return reservePeerItem("pantry", itemKey, quantity, params.notes || "");
  },

  async release_relief_pack(params = {}) {
    return releasePeerReservation("pantry", params.code);
  },
};
