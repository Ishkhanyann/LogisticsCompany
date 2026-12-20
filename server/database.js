import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Pool } from 'pg';
import { acceptsDemoLogin, demoPassword, hosted, seed } from './store.js';

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const pool = connectionString ? new Pool({ connectionString, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 }) : null;
const databaseFile = resolve(process.env.TRACEAM_DB || '.data/traceam.json');
export const primaryStore = { id: 1, file: databaseFile };
export const isolatedDemoStore = { id: 2, file: databaseFile + '.demo' };
let localDemoStore;

export async function getDemoStore() {
  const configuredPassword = process.env.TRACEAM_DEMO_PASSWORD;
  if (hosted || (configuredPassword && configuredPassword !== demoPassword)) return isolatedDemoStore;
  if (!localDemoStore) {
    // A local file may have been seeded with a different password on an earlier run.
    const { users } = await readDatabase();
    localDemoStore = users.some(acceptsDemoLogin) ? primaryStore : isolatedDemoStore;
  }
  return localDemoStore;
}

pool?.on('error', (error) => console.error('TraceAM database connection error', error.code));

function upgrade(state) {
  state.sessions ??= {};
  state.attempts ??= {};
  return state;
}

function removeManagers(state) {
  const ids = new Set(state.users.filter((user) => user.role === 'manager').map((user) => user.id));
  if (!ids.size) return false;
  state.users = state.users.filter((user) => !ids.has(user.id));
  for (const [key, session] of Object.entries(state.sessions)) {
    if (ids.has(session.userId)) delete state.sessions[key];
  }
  return true;
}

function saveFile(file, state) {
  mkdirSync(dirname(file), { recursive: true });
  const temporary = file + '.tmp';
  writeFileSync(temporary, JSON.stringify(state, null, 2), { mode: 0o600 });
  renameSync(temporary, file);
}

async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function prepareRemote(store) {
  if (!store.initialization) {
    store.initialization = transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(194014630)');
      // The original JSON key order is part of existing ledger signatures.
      await client.query('CREATE TABLE IF NOT EXISTS traceam_state (id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
      const { rows } = await client.query('SELECT body FROM traceam_state WHERE id = $1 FOR UPDATE', [store.id]);
      if (!rows.length) {
        const state = seed({ publicDemo: store === isolatedDemoStore });
        await client.query('INSERT INTO traceam_state (id, body) VALUES ($1, $2)', [store.id, JSON.stringify(state)]);
      } else {
        const state = upgrade(JSON.parse(rows[0].body));
        if (removeManagers(state)) await client.query('UPDATE traceam_state SET body = $1 WHERE id = $2', [JSON.stringify(state), store.id]);
      }
    }).catch((error) => {
      store.initialization = undefined;
      throw error;
    });
  }
  return store.initialization;
}

export async function readDatabase(store = primaryStore) {
  if (pool) {
    await prepareRemote(store);
    const { rows } = await pool.query('SELECT body FROM traceam_state WHERE id = $1', [store.id]);
    return upgrade(JSON.parse(rows[0].body));
  }
  if (process.env.VERCEL === '1') throw new Error('Set DATABASE_URL in the Vercel project.');
  if (!store.localState) {
    const exists = existsSync(store.file);
    const state = exists ? upgrade(JSON.parse(readFileSync(store.file, 'utf8'))) : seed({ publicDemo: store === isolatedDemoStore });
    if (!exists || removeManagers(state)) saveFile(store.file, state);
    store.localState = state;
  }
  return store.localState;
}

export async function change(update, store = primaryStore) {
  if (pool) {
    await prepareRemote(store);
    return transaction(async (client) => {
      const { rows } = await client.query('SELECT body FROM traceam_state WHERE id = $1 FOR UPDATE', [store.id]);
      const state = upgrade(JSON.parse(rows[0].body));
      const result = update(state);
      await client.query('UPDATE traceam_state SET body = $1 WHERE id = $2', [JSON.stringify(state), store.id]);
      return result;
    });
  }
  if (!store.localState) await readDatabase(store);
  const state = structuredClone(store.localState);
  const result = update(state);
  saveFile(store.file, state);
  store.localState = state;
  return result;
}
