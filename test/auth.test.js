import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { app } from '../app.js';

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  delete process.env.BASIC_AUTH_USER;
  delete process.env.BASIC_AUTH_PASS;
});

const basic = (user, pass) => 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');

test('Auth: disabled by default (no env vars) so local use is unchanged', async () => {
  const res = await fetch(`${baseUrl}/api/config`);
  assert.equal(res.status, 200);
});

test('Auth: stays disabled if only one of the two variables is set', async () => {
  process.env.BASIC_AUTH_USER = 'admin';
  const res = await fetch(`${baseUrl}/api/config`);
  assert.equal(res.status, 200);
});

test('Auth: stays disabled when the variables are empty strings', async () => {
  process.env.BASIC_AUTH_USER = '';
  process.env.BASIC_AUTH_PASS = '';
  const res = await fetch(`${baseUrl}/api/config`);
  assert.equal(res.status, 200);
});

test('Auth: enabled -> rejects missing credentials with a Basic challenge', async () => {
  process.env.BASIC_AUTH_USER = 'admin';
  process.env.BASIC_AUTH_PASS = 's3cret';
  const res = await fetch(`${baseUrl}/api/config`);
  assert.equal(res.status, 401);
  assert.match(res.headers.get('www-authenticate') || '', /^Basic realm=/);
});

test('Auth: enabled -> protects the dashboard page and write endpoints too', async () => {
  process.env.BASIC_AUTH_USER = 'admin';
  process.env.BASIC_AUTH_PASS = 's3cret';
  assert.equal((await fetch(`${baseUrl}/`)).status, 401);
  const post = await fetch(`${baseUrl}/api/leads/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state: 'MA', specialties: ['orthopaedic'], ai_enrich: true }),
  });
  assert.equal(post.status, 401);
});

test('Auth: enabled -> rejects wrong user or wrong password', async () => {
  process.env.BASIC_AUTH_USER = 'admin';
  process.env.BASIC_AUTH_PASS = 's3cret';
  for (const header of [basic('admin', 'nope'), basic('root', 's3cret'), basic('', ''), 'Basic !!!notbase64', 'Bearer abc']) {
    const res = await fetch(`${baseUrl}/api/config`, { headers: { Authorization: header } });
    assert.equal(res.status, 401, `expected 401 for ${header}`);
  }
});

test('Auth: enabled -> accepts correct credentials, including a colon in the password', async () => {
  process.env.BASIC_AUTH_USER = 'admin';
  process.env.BASIC_AUTH_PASS = 'pa:ss:word';
  const res = await fetch(`${baseUrl}/api/config`, { headers: { Authorization: basic('admin', 'pa:ss:word') } });
  assert.equal(res.status, 200);
  const page = await fetch(`${baseUrl}/`, { headers: { Authorization: basic('admin', 'pa:ss:word') } });
  assert.equal(page.status, 200);
});
