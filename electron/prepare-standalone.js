/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const standaloneDir = path.join(root, ".next", "standalone");
const staticSrc = path.join(root, ".next", "static");
const staticDst = path.join(standaloneDir, ".next", "static");
const publicSrc = path.join(root, "public");
const publicDst = path.join(standaloneDir, "public");

if (!fs.existsSync(path.join(standaloneDir, "server.js"))) {
  console.error("Missing .next/standalone/server.js. Run `npm.cmd run build` first.");
  process.exit(1);
}

if (fs.existsSync(staticSrc)) {
  fs.rmSync(staticDst, { recursive: true, force: true });
  fs.cpSync(staticSrc, staticDst, { recursive: true });
  console.log("Copied .next/static into .next/standalone/.next/static");
}

if (fs.existsSync(publicSrc)) {
  fs.rmSync(publicDst, { recursive: true, force: true });
  fs.cpSync(publicSrc, publicDst, { recursive: true });
  console.log("Copied public/ into .next/standalone/public");
}

// Ensure no developer database, backups, or .env files leak into standalone
for (const folder of ["data", "backups"]) {
  const target = path.join(standaloneDir, folder);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
}
for (const entry of fs.readdirSync(standaloneDir)) {
  if (entry.startsWith(".env")) {
    fs.rmSync(path.join(standaloneDir, entry), { force: true });
  }
}

console.log("Standalone bundle prepared cleanly.");
