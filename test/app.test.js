const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

test('application includes its frontend entry point', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  assert.match(html, /Wangkaphor School/);
  assert.match(html, /id="app"/);
  assert.match(html, /id="authButton"/);
});

test('seeded application API supports login and public content', async () => {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: '3131' },
    stdio: 'ignore'
  });

  try {
    let ready = false;
    for (let i = 0; i < 30; i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      try {
        const settings = await fetch('http://127.0.0.1:3131/api/settings');
        if (settings.ok) { ready = true; break; }
      } catch {}
    }
    assert.equal(ready, true);

    const login = await fetch('http://127.0.0.1:3131/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@wangkaphor.ac.th', password: 'admin123' })
    });
    assert.equal(login.status, 200);
    const loginBody = await login.json();
    assert.equal(loginBody.user.role, 'admin');

    const activities = await fetch('http://127.0.0.1:3131/api/activities');
    assert.equal(activities.status, 200);
    assert.ok((await activities.json()).length >= 3);
  } finally {
    child.kill('SIGTERM');
  }
});
