const { spawn } = require('child_process');
const path = require('path');
const http = require('http');

const fs = require('fs');

const isWin = process.platform === 'win32';
const pythonCmd = isWin ? 'python' : 'python3';
const backendDir = path.resolve(__dirname, '../backend');

function isBackendRunning() {
  return new Promise((resolve) => {
    const req = http.get('http://127.0.0.1:8000/api/', () => resolve(true));
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.setTimeout(600);
  });
}

async function start() {
  const running = await isBackendRunning();
  let backendProc = null;

  if (!running) {
    console.log('\x1b[32m%s\x1b[0m', '⚡ [AgriConnect] Starting Python FastAPI backend (port 8000)...');
    backendProc = spawn(pythonCmd, ['-m', 'uvicorn', 'server:app', '--host', '0.0.0.0', '--port', '8000'], {
      cwd: backendDir,
      stdio: 'inherit',
      shell: isWin
    });

    backendProc.on('error', (err) => {
      console.error('\x1b[31m%s\x1b[0m', '❌ Backend error: ' + err.message);
    });
  } else {
    console.log('\x1b[32m%s\x1b[0m', '✔ [AgriConnect] Backend server is already active on http://localhost:8000');
  }

  console.log('\x1b[36m%s\x1b[0m', '⚡ [AgriConnect] Starting React frontend (port 3000)...');
  const npmCmd = isWin ? 'npm.cmd' : 'npm';
  const frontendProc = spawn(npmCmd, ['run', 'dev:frontend-only'], {
    cwd: __dirname,
    stdio: 'inherit',
    shell: isWin
  });

  frontendProc.on('error', (err) => {
    console.error('\x1b[31m%s\x1b[0m', '❌ Frontend error: ' + err.message);
  });

  let isCleaningUp = false;
  const cleanup = () => {
    if (isCleaningUp) return;
    isCleaningUp = true;
    if (backendProc) {
      try { backendProc.kill(); } catch (e) {}
    }
    if (frontendProc) {
      try { frontendProc.kill(); } catch (e) {}
    }
    process.exit(0);
  };

  frontendProc.on('exit', () => cleanup());
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

start();
