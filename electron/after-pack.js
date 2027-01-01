/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const projectRoot = path.resolve(__dirname, "..");
  const srcNodeModules = path.join(
    projectRoot,
    ".next",
    "standalone",
    "node_modules"
  );
  const dstNodeModules = path.join(
    context.appOutDir,
    "resources",
    "standalone",
    "node_modules"
  );

  if (!fs.existsSync(srcNodeModules)) {
    throw new Error(`Missing standalone node_modules at ${srcNodeModules}`);
  }

  fs.rmSync(dstNodeModules, { recursive: true, force: true });
  fs.cpSync(srcNodeModules, dstNodeModules, { recursive: true });
  console.log(`Copied standalone node_modules to ${dstNodeModules}`);
};
