import { actions as rootActions } from "../actions.js";
import { getPeerStoreState } from "./peerStore.js";
import { validateManifest } from "./validator.js";

/**
 * Registers RelayGrid tools via browser WebMCP (`navigator.modelContext`) when available,
 * with safe feature detection and graceful fallback when not exposed by the host browser.
 */
export function registerWebMcpTools() {
  const toolDefinitions = [
    {
      name: "get_relaygrid_inventory",
      description: "Read live RelayGrid emergency peer inventory across shelter, pharmacy, and pantry.",
      inputSchema: { type: "object", properties: {} },
      execute: async () => getPeerStoreState().peers,
    },
    {
      name: "validate_agentic_manifest",
      description: "Validate an Open Agentic Web agent-manifest.json payload against MVP conformance rules.",
      inputSchema: {
        type: "object",
        properties: { manifest: { type: "object" } },
        required: ["manifest"],
      },
      execute: async ({ manifest }) => validateManifest(manifest),
    },
    {
      name: "list_relaygrid_saved_plans",
      description: "List confirmed RelayGrid emergency relief plans saved locally in this browser.",
      inputSchema: { type: "object", properties: {} },
      execute: async () => rootActions.list_saved_plans(),
    },
  ];

  const mc = typeof globalThis !== "undefined" ? globalThis.navigator?.modelContext : undefined;
  if (!mc) {
    return {
      supported: false,
      mode: "browser-fallback",
      registeredTools: toolDefinitions.map((t) => t.name),
    };
  }

  const registered = [];
  for (const def of toolDefinitions) {
    try {
      if (typeof mc.registerTool === "function") {
        mc.registerTool(def);
        registered.push(def.name);
      } else if (typeof mc.provideContext === "function") {
        mc.provideContext({ tools: toolDefinitions });
        registered.push(...toolDefinitions.map((t) => t.name));
        break;
      }
    } catch {
      // Ignore partial WebMCP implementation errors
    }
  }

  return {
    supported: registered.length > 0,
    mode: registered.length > 0 ? "navigator.modelContext" : "browser-fallback",
    registeredTools: registered.length > 0 ? registered : toolDefinitions.map((t) => t.name),
  };
}
