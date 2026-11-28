import {
  getPeerInventory,
  releasePeerReservation,
  reservePeerItem,
} from "../../src/peerStore.js";

export const toolSchemas = {
  check_shelter_capacity: {
    description: "Check live available beds, medical backup-power bays, and quiet family pods at Harbor Civic Shelter.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  reserve_medical_bay: {
    description: "Reserve an anonymous accessible cot, medical backup-power bay, or family pod and receive a check-in code.",
    parameters: {
      type: "object",
      properties: {
        itemKey: {
          type: "string",
          enum: ["medical_backup_bays", "wheelchair_cots", "family_pods"],
        },
        quantity: { type: "integer", minimum: 1, maximum: 3 },
        notes: { type: "string" },
      },
      required: ["itemKey"],
    },
  },
  release_medical_bay: {
    description: "Release a previously reserved shelter slot by confirmation code.",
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
  async check_shelter_capacity() {
    return {
      ok: true,
      peer: getPeerInventory("shelter"),
    };
  },

  async reserve_medical_bay(params = {}) {
    const itemKey = params.itemKey || "medical_backup_bays";
    const quantity = params.quantity || 1;
    return reservePeerItem("shelter", itemKey, quantity, params.notes || "");
  },

  async release_medical_bay(params = {}) {
    return releasePeerReservation("shelter", params.code);
  },
};
