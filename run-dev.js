const { spawn } = require('child_process');
const path = require('path');
const http = require('http');

function checkBackend() {
  return new Promise((resolve) => {
    const req = http.get('http://127.0.0.1:8000/api/', () => resolve(true));
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.setTimeout(600);
  });
}

async function main() {
  const isWin = process.platform === 'win32';
  const pythonCmd = isWin ? 'python' : 'python3';
  const npmCmd = isWin ? 'npm.cmd' : 'npm';
  
  const backendDir = path.resolve(__dirname, 'Farm-connect-main/backend');
  const frontendDir = path.resolve(__dirname, 'Farm-connect-main/frontend');

  const running = await checkBackend();
  let backend = null;
  if (!running) {
    console.log('\x1b[32m%s\x1b[0m', '[AgriConnect] Starting Python FastAPI backend on port 8000...');
    backend = spawn(pythonCmd, ['-m', 'uvicorn', 'server:app', '--host', '0.0.0.0', '--port', '8000'], {
      cwd: backendDir,
      stdio: 'inherit',
      shell: isWin
    });
    backend.on('error', (err) => console.error('Backend error:', err));
  } else {
    console.log('\x1b[32m%s\x1b[0m', '✔ [AgriConnect] Backend is already running on http://localhost:8000');
  }

  console.log('\x1b[36m%s\x1b[0m', '[AgriConnect] Starting React frontend on port 3000...');
  const frontend = spawn(npmCmd, ['run', 'dev:frontend-only'], {
    cwd: frontendDir,
    stdio: 'inherit',
    shell: isWin
  });
  frontend.on('error', (err) => console.error('Frontend error:', err));

  const cleanup = () => {
    if (backend) {
      try { backend.kill(); } catch (e) {}
    }
    if (frontend) {
      try { frontend.kill(); } catch (e) {}
    }
    process.exit();
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

main();
