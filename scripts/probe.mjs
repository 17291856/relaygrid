import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PROBE_PORT || 5189);

const child = spawn(process.execPath, [path.join(ROOT, "scripts", "serve.mjs")], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ["ignore", "pipe", "pipe"],
});

const ready = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("Server startup timed out")), 5000);
  child.stdout.on("data", (chunk) => {
    if (String(chunk).includes("running at")) {
      clearTimeout(timer);
      resolve();
    }
  });
  child.stderr.on("data", (chunk) => {
    clearTimeout(timer);
    reject(new Error(String(chunk)));
  });
});

const ENDPOINTS = [
  "/",
  "/styles.css",
  "/src/main.js",
  "/src/engine.js",
  "/src/validator.js",
  "/src/peerStore.js",
  "/src/peerPage.js",
  "/src/webmcp.js",
  "/actions.js",
  "/agent-manifest.json",
  "/relaygrid.network.json",
  "/links.json",
  "/.well-known/nsdeploy/manifest.json",
  "/peers/shelter/index.html",
  "/peers/shelter/agent-manifest.json",
  "/peers/shelter/shelter.network.json",
  "/peers/shelter/actions.js",
  "/peers/pharmacy/index.html",
  "/peers/pharmacy/agent-manifest.json",
  "/peers/pharmacy/pharmacy.network.json",
  "/peers/pharmacy/actions.js",
  "/peers/pantry/index.html",
  "/peers/pantry/agent-manifest.json",
  "/peers/pantry/pantry.network.json",
  "/peers/pantry/actions.js",
];

try {
  await ready;
  for (const ep of ENDPOINTS) {
    const res = await fetch(`http://127.0.0.1:${PORT}${ep}`);
    const cors = res.headers.get("access-control-allow-origin");
    if (res.status !== 200) {
      throw new Error(`Endpoint ${ep} returned HTTP ${res.status}`);
    }
    if (cors !== "*") {
      throw new Error(`Endpoint ${ep} missing CORS header (got ${cors})`);
    }
    if (ep.endsWith(".json")) {
      await res.json();
    } else {
      await res.text();
    }
    console.log(`OK 200 CORS=* ${ep}`);
  }
  console.log(`All ${ENDPOINTS.length} endpoints verified cleanly.`);
} finally {
  child.kill();
}
