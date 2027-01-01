/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, shell } = require("electron");
const { spawn, execSync } = require("node:child_process");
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
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>ADNEX Invoice — Starting...</title>
<style>
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#f8fafc; color:#0f172a; display:flex; align-items:center; justify-content:center; height:100vh; }
  .card { text-align:center; padding:32px; }
  .logo { width:56px; height:56px; border-radius:14px; background:linear-gradient(135deg,#2563eb,#4338ca); color:#fff; font-weight:700; font-size:26px; display:inline-flex; align-items:center; justify-content:center; margin-bottom:16px; }
  h1 { margin:0; font-size:20px; font-weight:700; }
  p { margin:8px 0 0; font-size:13px; color:#64748b; }
</style>
</head>
<body>
  <div class="card">
    <div class="logo">A</div>
    <h1>ADNEX Invoice</h1>
    <p>Starting local server…</p>
  </div>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

async function createDesktopWindow() {
  const projectRoot = path.resolve(__dirname, "..");
  const nextBin = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");
  const dbPath = path.join(app.getPath("userData"), "adnex-invoice.db");
  const backupsDir = path.join(app.getPath("documents"), "ADNEX Invoice Backups");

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
        ADNEX_BACKUPS_DIR: backupsDir,
      },
      stdio: "ignore",
      windowsHide: true,
    }
  );

  await waitForServerReady(`${serverOrigin}/login`);
  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(`${serverOrigin}/login`);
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
