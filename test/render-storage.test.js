const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');

test('server creates configured storage directories before opening SQLite', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wangkaphor-render-'));
  const dataDir = path.join(root, 'data');
  const uploadsDir = path.join(root, 'uploads');
  const portServer = net.createServer();
  await new Promise(resolve => portServer.listen(0, '127.0.0.1', resolve));
  const { port } = portServer.address();
  await new Promise(resolve => portServer.close(resolve));

  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dataDir,
      UPLOADS_DIR: uploadsDir,
      INITIAL_ADMIN_PASSWORD: crypto.randomBytes(24).toString('base64url')
    },
    stdio: 'ignore'
  });
  const base = `http://127.0.0.1:${port}`;

  try {
    let response;
    for (let i = 0; i < 50; i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      try {
        response = await fetch(`${base}/api/settings`);
        if (response.ok) break;
      } catch {}
    }

    assert.ok(response?.ok, 'server should answer after creating missing storage directories');
    assert.ok(fs.existsSync(path.join(dataDir, 'school.db')));
    assert.ok(fs.existsSync(uploadsDir));
  } finally {
    child.kill('SIGTERM');
    await new Promise(resolve => child.once('exit', resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});
