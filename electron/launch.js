/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync, spawn } = require("node:child_process");

const projectRoot = path.resolve(__dirname, "..");
const buildIdPath = path.join(projectRoot, ".next", "BUILD_ID");

if (!fs.existsSync(buildIdPath)) {
  console.log("Production build not found. Building Next.js app...");
  const buildRes = spawnSync("npm.cmd", ["run", "build"], {
    cwd: projectRoot,
    stdio: "inherit",
    shell: true,
  });
  if (buildRes.status !== 0) {
    process.exit(buildRes.status ?? 1);
  }
}

const electronBinary = require("electron");
const child = spawn(electronBinary, ["."], {
  cwd: projectRoot,
  stdio: "inherit",
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
