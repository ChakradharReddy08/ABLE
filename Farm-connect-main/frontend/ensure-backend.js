const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

function checkBackend(host, port) {
  return new Promise((resolve) => {
    const req = http.get({
      host: host,
      port: port,
      path: '/api/',
      timeout: 1500
    }, (res) => {
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function main() {
  const isRunning = await checkBackend('127.0.0.1', 8000);
  if (isRunning) {
    console.log('\x1b[32m%s\x1b[0m', '✔ [AgriConnect] Backend server is already running on http://localhost:8000');
    return;
  }

  console.log('\x1b[33m%s\x1b[0m', '⚡ [AgriConnect] Backend server is NOT running. Automatically starting Python FastAPI backend...');
  const backendDir = path.resolve(__dirname, '../backend');
  
  const isWin = process.platform === 'win32';
  const pythonCmd = isWin ? 'python' : 'python3';

  try {
    const child = spawn(pythonCmd, ['-m', 'uvicorn', 'server:app', '--host', '0.0.0.0', '--port', '8000'], {
      cwd: backendDir,
      stdio: 'ignore',
      detached: true,
      shell: isWin
    });
    child.unref();

    // Poll until backend is ready (up to 15 seconds)
    for (let i = 0; i < 15; i++) {
      await new Promise(r => setTimeout(r, 1000));
      const ready = await checkBackend('127.0.0.1', 8000);
      if (ready) {
        console.log('\x1b[32m%s\x1b[0m', '✔ [AgriConnect] Python backend successfully started on http://localhost:8000!');
        return;
      }
    }
    console.log('\x1b[33m%s\x1b[0m', '⚠️ [AgriConnect] Backend start requested, proceeding with frontend launch...');
  } catch (err) {
    console.error('\x1b[31m%s\x1b[0m', '❌ [AgriConnect] Failed to auto-start backend: ' + err.message);
  }
}

main();
