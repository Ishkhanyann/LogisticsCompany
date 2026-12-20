import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { roleLabels } from '../shared/domain.js';

test('each advertised demo role can sign in without exposing the private workspace', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'traceam-demo-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.VERCEL;
  process.env.TRACEAM_DB = join(directory, 'traceam.json');
  const privatePassword = randomBytes(24).toString('hex');
  process.env.TRACEAM_DEMO_PASSWORD = privatePassword;

  const { default: app } = await import('../server/index.js');
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const api = 'http://127.0.0.1:' + server.address().port + '/api';

  async function signIn(email, password) {
    const response = await fetch(api + '/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const me = await fetch(api + '/me', { headers: { cookie } });
    const user = await response.json();
    assert.deepEqual(await me.json(), user);
    return { user, cookie };
  }

  const response = await fetch(api + '/demo');
  assert.equal(response.status, 200);
  const { password, roles } = await response.json();
  assert.ok(typeof password === 'string' && password.length > 0, 'The picker needs a password');
  assert.ok(password !== privatePassword, 'Only public demo credentials belong in the picker');
  assert.deepEqual(roles, Object.keys(roleLabels));
  for (const role of roles) {
    const { user } = await signIn(role + '@trace.am', password);
    assert.equal(user.role, role);
  }

  const demoAdmin = await signIn('admin@trace.am', password);
  const privateAdmin = await signIn('admin@trace.am', privatePassword);
  const adminPage = await fetch(api + '/admin', { headers: { cookie: demoAdmin.cookie } });
  assert.equal(adminPage.status, 200);
  const { users } = await adminPage.json();
  assert.ok(users.some(({ id }) => id === demoAdmin.user.id));
  assert.ok(!users.some(({ id }) => id === privateAdmin.user.id));
});
