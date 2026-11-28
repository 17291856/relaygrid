/**
 * Open Agentic Web MVP Spec Conformance Validator (`oaw-check`)
 * Pure JS, zero external dependencies — runs identically in browser UI and Node CLI.
 */

function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function isNonEmptyString(val) {
  return typeof val === "string" && val.trim().length > 0;
}

export function validateManifest(manifest) {
  const errors = [];
  const warnings = [];

  if (!isPlainObject(manifest)) {
    return {
      valid: false,
      errors: ["Manifest root must be a JSON object."],
      warnings,
      summary: null,
    };
  }

  if (!isNonEmptyString(manifest.name)) {
    errors.push("Missing required non-empty string field: 'name'.");
  }

  if (!Array.isArray(manifest.networks) || manifest.networks.length === 0) {
    errors.push("Missing required 'networks' array with at least one network entry.");
  }

  let defaultNetworkPath = null;
  let frontAgent = null;

  const networkList = Array.isArray(manifest.networks) ? manifest.networks : [];
  networkList.forEach((entry, idx) => {
    const label = isPlainObject(entry) && isNonEmptyString(entry.name) ? entry.name : `networks[${idx}]`;
    if (!isPlainObject(entry)) {
      errors.push(`${label}: network entry must be an object.`);
      return;
    }
    for (const key of ["name", "front_man", "hocon"]) {
      if (!isNonEmptyString(entry[key])) errors.push(`${label}: network entry missing non-empty '${key}' field.`);
    }
    if (idx === 0) {
      defaultNetworkPath = isNonEmptyString(entry.hocon) ? entry.hocon : null;
      frontAgent = isNonEmptyString(entry.front_man) ? entry.front_man : null;
    }
  });

  if (manifest.allowed_peers === undefined) {
    errors.push("Missing required 'allowed_peers' policy ('open', 'same-origin', or string array).");
  } else if (
    manifest.allowed_peers !== "open" &&
    manifest.allowed_peers !== "same-origin" &&
    (!Array.isArray(manifest.allowed_peers) ||
      manifest.allowed_peers.length === 0 ||
      !manifest.allowed_peers.every(isNonEmptyString))
  ) {
    errors.push("'allowed_peers' must be 'open', 'same-origin', or a non-empty array of peer strings.");
  } else if (manifest.allowed_peers === "open") {
    warnings.push("Peer policy is 'open'; recommended only for public responder endpoints.");
  }

  let actionTools = [];
  if (manifest.actions !== undefined) {
    if (!isPlainObject(manifest.actions)) {
      errors.push("'actions' must be an object when present.");
    } else {
      if (!isNonEmptyString(manifest.actions.module)) {
        errors.push("'actions.module' must be a non-empty module path.");
      }
      if (!Array.isArray(manifest.actions.agentTools) || !manifest.actions.agentTools.every(isNonEmptyString)) {
        errors.push("'actions.agentTools' must be an array of tool names.");
      } else {
        actionTools = manifest.actions.agentTools;
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      name: manifest.name || "(unnamed)",
      defaultNetworkPath,
      frontAgent,
      allowedPeers: manifest.allowed_peers ?? null,
      actionTools,
    },
  };
}

export function validateNetwork(network, expectedFrontAgent = null, manifestActionTools = []) {
  const errors = [];
  const warnings = [];

  if (!isPlainObject(network)) {
    return {
      valid: false,
      errors: ["Network file must be a JSON object."],
      warnings,
      toolNames: [],
    };
  }

  if (!isPlainObject(network.metadata) || !isNonEmptyString(network.metadata.description)) {
    warnings.push("Missing 'metadata.description' in network definition.");
  }

  if (network.commondefs === undefined) {
    warnings.push("Missing 'commondefs' metadata section.");
  } else if (!isPlainObject(network.commondefs)) {
    errors.push("'commondefs' must be an object when provided.");
  }

  if (!Array.isArray(network.tools) || network.tools.length === 0) {
    errors.push("Network 'tools' must be a non-empty array of agent definitions.");
    return {
      valid: false,
      errors,
      warnings,
      toolNames: [],
    };
  }

  const definedAgents = new Set();
  for (const [idx, tool] of network.tools.entries()) {
    const label = isNonEmptyString(tool?.name) ? tool.name : `tools[${idx}]`;
    if (!isPlainObject(tool)) {
      errors.push(`${label}: entry must be an object.`);
      continue;
    }
    if (!isNonEmptyString(tool.name)) {
      errors.push(`${label}: missing non-empty 'name'.`);
    } else if (definedAgents.has(tool.name)) {
      errors.push(`Duplicate agent name '${tool.name}' in network tools.`);
    } else {
      definedAgents.add(tool.name);
    }

    if (!isPlainObject(tool.function)) {
      errors.push(`${label}: missing 'function' schema object.`);
    } else {
      if (!isNonEmptyString(tool.function.description)) {
        errors.push(`${label}: missing 'function.description'.`);
      }
      if (!isPlainObject(tool.function.parameters) || tool.function.parameters.type !== "object") {
        errors.push(`${label}: 'function.parameters' must be a JSON Schema object with type='object'.`);
      } else if (!isPlainObject(tool.function.parameters.properties)) {
        errors.push(`${label}: 'function.parameters.properties' must be an object.`);
      }
    }

    if (!isNonEmptyString(tool.instructions)) {
      errors.push(`${label}: missing non-empty 'instructions'.`);
    }

    if (!Array.isArray(tool.tools) || !tool.tools.every(isNonEmptyString)) {
      errors.push(`${label}: 'tools' must be an array of tool/peer strings.`);
    }
  }

  if (expectedFrontAgent && !definedAgents.has(expectedFrontAgent)) {
    errors.push(`Manifest front_man '${expectedFrontAgent}' is not defined in network.tools.`);
  }

  const actionSet = new Set(manifestActionTools);
  for (const tool of network.tools) {
    if (!isPlainObject(tool) || !Array.isArray(tool.tools)) continue;
    for (const ref of tool.tools) {
      const isExternalRef =
        ref.startsWith("peer://") || ref.startsWith("https://") || ref.startsWith("http://");
      if (!definedAgents.has(ref) && !actionSet.has(ref) && !isExternalRef) {
        errors.push(
          `Agent '${tool.name}' references unknown tool '${ref}' (not in network.tools, actions.agentTools, or peer URI).`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    toolNames: Array.from(definedAgents),
  };
}

export function flattenLinks(links) {
  const flat = {};
  if (isPlainObject(links) && isPlainObject(links.networks)) {
    for (const map of Object.values(links.networks)) {
      if (isPlainObject(map)) Object.assign(flat, map);
    }
  }
  return flat;
}

export function validateLinks(links) {
  const errors = [];
  const warnings = [];

  if (!isPlainObject(links)) {
    return {
      valid: false,
      errors: ["links.json must be a JSON object: { version: 1, networks: { <network>: { <ref>: <url> } } }."],
      warnings,
      count: 0,
    };
  }
  if (links.version !== 1) errors.push("links.json 'version' must be 1.");
  if (!isPlainObject(links.networks)) {
    errors.push("links.json missing 'networks' object mapping local network names to symbolic peer references.");
    return { valid: false, errors, warnings, count: 0 };
  }
  for (const [net, map] of Object.entries(links.networks)) {
    if (!isPlainObject(map)) errors.push(`links.json networks.${net} must be an object of symbolic reference -> peer URL.`);
  }

  const entries = Object.entries(flattenLinks(links));
  if (entries.length === 0) {
    warnings.push("links.json contains zero peer mappings.");
  }

  for (const [key, value] of entries) {
    if (!isNonEmptyString(key)) {
      errors.push("links.json contains an empty key.");
    }
    if (!isNonEmptyString(value)) {
      errors.push(`Link target for '${key}' must be a non-empty manifest path or URL.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    count: entries.length,
  };
}

export function auditBundle({ manifest, network, links = null, baseLabel = "Site" }) {
  const manifestRes = validateManifest(manifest);
  const networkRes = validateNetwork(
    network,
    manifestRes.summary?.frontAgent || null,
    manifestRes.summary?.actionTools || []
  );
  const linksRes = links ? validateLinks(links) : null;

  const errors = [
    ...manifestRes.errors.map((e) => `[${baseLabel} manifest] ${e}`),
    ...networkRes.errors.map((e) => `[${baseLabel} network] ${e}`),
    ...(linksRes ? linksRes.errors.map((e) => `[${baseLabel} links] ${e}`) : []),
  ];

  const warnings = [
    ...manifestRes.warnings.map((w) => `[${baseLabel} manifest] ${w}`),
    ...networkRes.warnings.map((w) => `[${baseLabel} network] ${w}`),
    ...(linksRes ? linksRes.warnings.map((w) => `[${baseLabel} links] ${w}`) : []),
  ];

  return {
    baseLabel,
    valid: errors.length === 0,
    errors,
    warnings,
    manifest: manifestRes,
    network: networkRes,
    links: linksRes,
  };
}
