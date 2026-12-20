const fs = require('fs');
const os = require('os');
const path = require('path');
const bcrypt = require('bcryptjs');
const { MockStore } = require('../src/store/mockStore');
const { createApp } = require('../src/app');

async function setup(fabricMode = 'mock') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'land-ledger-'));
  const postgres = fabricMode === 'fabric' && process.env.DATABASE_MODE === 'postgres';
  const store = postgres ? await new (require('../src/store/postgresStore').PostgresStore)(process.env.POSTGRES_URL).init() : await new MockStore(path.join(root, 'ledger.json')).init();
  const makeUser = async (name, email, role, password) => store.createUser({ name, email, role, passwordHash: await bcrypt.hash(password, 4) });
  const accounts = {
    authority: await makeUser('Authority', 'authority@test.local', 'authority', 'Authority@123'),
    owner: await makeUser('Owner', 'owner@test.local', 'owner', 'Owner@123'),
    buyer: await makeUser('Buyer', 'buyer@test.local', 'buyer', 'Buyer@123')
  };
  const app = createApp({ store, options: { jwtSecret: 'test-secret', uploadDir: path.join(root, 'uploads'), databaseMode: postgres ? 'postgres' : 'mock', fabricMode } });
  const server = await new Promise(resolve => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (method, url, { token, body, form } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload = JSON.stringify(body);
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (form) payload = form;
    const response = await fetch(base + url, { method, headers, body: payload });
    const text = await response.text();
    let parsed;
    try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
    return { txId: response.headers.get("x-fabric-tx-id"), status: response.status, body: parsed };
  };
  const login = async (email, password) => (await request('POST', '/api/auth/login', { body: { email, password } })).body.token;
  return { store, accounts, request, login, close: async () => { await new Promise(resolve => server.close(resolve)); if (postgres) await store.close(); } };
}

module.exports = { setup };
