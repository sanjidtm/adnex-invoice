/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, shell } = require("electron");
const { spawn, execSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

app.setName("ADNEX Invoice");

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let serverProcess = null;
let serverOrigin = "";

function checkPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once("error", () => resolve(false));
    tester.once("listening", () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, "127.0.0.1");
  });
}

function getFreeLocalPort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function pickServerPort() {
  const preferredFree = await checkPortAvailable(3200);
  if (preferredFree) return 3200;
  return getFreeLocalPort();
}

function waitForServerReady(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error("Timed out waiting for local ADNEX Invoice server."));
        return;
      }
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else {
          setTimeout(probe, 250);
        }
      });
      req.on("error", () => {
        setTimeout(probe, 250);
      });
      req.end();
    };
    probe();
  });
}

function stopLocalServer() {
  if (!serverProcess || serverProcess.killed) {
    serverProcess = null;
    return;
  }
  const pid = serverProcess.pid;
  try {
    if (process.platform === "win32" && pid) {
      execSync(`taskkill /pid ${pid} /T /F`, { stdio: "ignore" });
    } else {
      serverProcess.kill("SIGTERM");
    }
  } catch {
    try {
      serverProcess.kill();
    } catch {
      // ignore
    }
  }
  serverProcess = null;
}

function getLoadingDataUrl() {
  let logoImgTag = `<div class="logo">A</div>`;
  try {
    const logoPath = app.isPackaged
      ? path.join(process.resourcesPath, "standalone", "public", "adnex-solvix-logo.png")
      : path.join(__dirname, "..", "public", "adnex-solvix-logo.png");
    if (fs.existsSync(logoPath)) {
      const b64 = fs.readFileSync(logoPath).toString("base64");
      logoImgTag = `<div class="logo-wrap"><img src="data:image/png;base64,${b64}" alt="ADNEX SOLVIX" /></div>`;
    }
  } catch {
    // fallback to A badge
  }
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>ADNEX Invoice — Starting...</title>
<style>
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#f8fafc; color:#0f172a; display:flex; align-items:center; justify-content:center; height:100vh; }
  .card { text-align:center; padding:32px; }
  .logo-wrap { display:inline-block; background:#fff; padding:14px 20px; border-radius:14px; border:1px solid #e2e8f0; margin-bottom:16px; }
  .logo-wrap img { height:48px; width:auto; display:block; }
  .logo { width:56px; height:56px; border-radius:14px; background:linear-gradient(135deg,#16a34a,#15803d); color:#fff; font-weight:700; font-size:26px; display:inline-flex; align-items:center; justify-content:center; margin-bottom:16px; }
  h1 { margin:0; font-size:18px; font-weight:700; }
  p { margin:8px 0 0; font-size:13px; color:#64748b; }
</style>
</head>
<body>
  <div class="card">
    ${logoImgTag}
    <h1>ADNEX SOLVIX Invoice</h1>
    <p>Starting local server…</p>
  </div>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function getErrorDataUrl(message, logPath) {
  const safeMsg = String(message)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const safeLog = String(logPath)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>ADNEX Invoice — Startup Error</title>
<style>
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#fef2f2; color:#7f1d1d; display:flex; align-items:center; justify-content:center; height:100vh; padding:24px; }
  .card { max-width:560px; background:#fff; border:1px solid #fecaca; border-radius:12px; padding:28px; box-shadow:0 2px 10px rgba(0,0,0,0.05); }
  h1 { margin:0 0 8px; font-size:18px; color:#991b1b; }
  p { margin:8px 0; font-size:13px; color:#334155; line-height:1.5; }
  code { display:block; margin-top:8px; padding:10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; font-size:12px; word-break:break-all; color:#0f172a; }
</style>
</head>
<body>
  <div class="card">
    <h1>ADNEX Invoice failed to start</h1>
    <p>${safeMsg}</p>
    <p>Server log file:</p>
    <code>${safeLog}</code>
  </div>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

async function createDesktopWindow() {
  const userDataDir = app.getPath("userData");
  fs.mkdirSync(userDataDir, { recursive: true });
  const dbPath = path.join(userDataDir, "adnex-invoice-real.db");
  const attachmentsDir = path.join(userDataDir, "attachments");
  const backupsDir = path.join(app.getPath("documents"), "ADNEX Invoice Backups");
  const logPath = path.join(userDataDir, "server.log");
  const logStream = fs.createWriteStream(logPath, { flags: "w" });

  const port = await pickServerPort();
  serverOrigin = `http://127.0.0.1:${port}`;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: "ADNEX Invoice",
    icon: path.join(__dirname, "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.on("page-title-updated", (event) => {
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle("ADNEX Invoice");
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(serverOrigin)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(serverOrigin) && !url.startsWith("data:text/html")) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(getLoadingDataUrl());

  let earlyExitError = null;

  if (app.isPackaged) {
    const standaloneDir = path.join(process.resourcesPath, "standalone");
    const serverJs = path.join(standaloneDir, "server.js");
    logStream.write(`[${new Date().toISOString()}] Starting packaged server: ${serverJs} on ${serverOrigin}\n`);
    serverProcess = spawn(process.execPath, [serverJs], {
      cwd: standaloneDir,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        NODE_ENV: "production",
        PORT: String(port),
        HOSTNAME: "127.0.0.1",
        ADNEX_DB_PATH: dbPath,
        ADNEX_ATTACHMENTS_DIR: attachmentsDir,
        ADNEX_BACKUPS_DIR: backupsDir,
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
  } else {
    const projectRoot = path.resolve(__dirname, "..");
    const nextBin = path.join(
      projectRoot,
      "node_modules",
      "next",
      "dist",
      "bin",
      "next"
    );
    logStream.write(`[${new Date().toISOString()}] Starting dev-desktop server on ${serverOrigin}\n`);
    serverProcess = spawn(
      process.execPath,
      [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: projectRoot,
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: "1",
          NODE_ENV: "production",
          ADNEX_DB_PATH: dbPath,
          ADNEX_ATTACHMENTS_DIR: attachmentsDir,
          ADNEX_BACKUPS_DIR: backupsDir,
        },
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      }
    );
  }

  if (serverProcess.stdout) {
    serverProcess.stdout.pipe(logStream);
  }
  if (serverProcess.stderr) {
    serverProcess.stderr.pipe(logStream);
  }
  serverProcess.on("exit", (code, signal) => {
    earlyExitError = `Local server exited unexpectedly (code=${code}, signal=${signal}).`;
    logStream.write(`[${new Date().toISOString()}] ${earlyExitError}\n`);
  });

  try {
    await Promise.race([
      waitForServerReady(`${serverOrigin}/login`),
      new Promise((_, reject) => {
        const iv = setInterval(() => {
          if (earlyExitError) {
            clearInterval(iv);
            reject(new Error(earlyExitError));
          }
        }, 150);
      }),
    ]);
    if (mainWindow && !mainWindow.isDestroyed()) {
      await mainWindow.loadURL(`${serverOrigin}/login`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Server failed to start.";
    if (mainWindow && !mainWindow.isDestroyed()) {
      await mainWindow.loadURL(getErrorDataUrl(msg, logPath));
    }
  }
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  createDesktopWindow().catch((err) => {
    console.error("Failed to start ADNEX Invoice desktop:", err);
    stopLocalServer();
    app.quit();
  });
});

app.on("window-all-closed", () => {
  stopLocalServer();
  app.quit();
});

app.on("before-quit", () => {
  stopLocalServer();
});
