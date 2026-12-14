import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.js');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// Regression guard for hosting: `node server.js` must start listening on $PORT,
// regardless of the working directory the host launches it from.
test('Startup: `node server.js` listens on $PORT and serves the app', async () => {
  const port = await getFreePort();
  const child = spawn(process.execPath, [serverPath], {
    cwd: os.tmpdir(),
    env: { ...process.env, PORT: String(port), BASIC_AUTH_USER: '', BASIC_AUTH_PASS: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });

  try {
    const deadline = Date.now() + 15000;
    let res = null;
    while (Date.now() < deadline && child.exitCode === null) {
      try {
        res = await fetch(`http://127.0.0.1:${port}/api/config`);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    assert.ok(res, `server never answered on port ${port}. Output:\n${output}`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.specialties.orthopaedic);

    const page = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(page.status, 200);
  } finally {
    child.kill();
  }
});
