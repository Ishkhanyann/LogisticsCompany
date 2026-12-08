import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Pool } from 'pg';
import { seed } from './store.js';

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const pool = connectionString ? new Pool({ connectionString, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 }) : null;
const databaseFile = resolve(process.env.TRACEAM_DB || '.data/traceam.json');
let localState;
let initialization;

pool?.on('error', (error) => console.error('TraceAM database connection error', error.code));

function upgrade(state) {
  state.sessions ??= {};
  state.attempts ??= {};
  return state;
}

function saveFile(state) {
  mkdirSync(dirname(databaseFile), { recursive: true });
  const temporary = databaseFile + '.tmp';
  writeFileSync(temporary, JSON.stringify(state, null, 2), { mode: 0o600 });
  renameSync(temporary, databaseFile);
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

async function prepareRemote() {
  if (!initialization) {
    initialization = transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(194014630)');
      // The original JSON key order is part of existing ledger signatures.
      await client.query('CREATE TABLE IF NOT EXISTS traceam_state (id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
      const { rowCount } = await client.query('SELECT id FROM traceam_state WHERE id = 1');
      if (!rowCount) await client.query('INSERT INTO traceam_state (id, body) VALUES (1, $1)', [JSON.stringify(seed())]);
    }).catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}

export async function readDatabase() {
  if (pool) {
    await prepareRemote();
    const { rows } = await pool.query('SELECT body FROM traceam_state WHERE id = 1');
    return upgrade(JSON.parse(rows[0].body));
  }
  if (process.env.VERCEL === '1') throw new Error('Set DATABASE_URL in the Vercel project.');
  if (!localState) {
    if (existsSync(databaseFile)) localState = upgrade(JSON.parse(readFileSync(databaseFile, 'utf8')));
    else {
      localState = seed();
      saveFile(localState);
    }
  }
  return localState;
}

export async function change(update) {
  if (pool) {
    await prepareRemote();
    return transaction(async (client) => {
      const { rows } = await client.query('SELECT body FROM traceam_state WHERE id = 1 FOR UPDATE');
      const state = upgrade(JSON.parse(rows[0].body));
      const result = update(state);
      await client.query('UPDATE traceam_state SET body = $1 WHERE id = 1', [JSON.stringify(state)]);
      return result;
    });
  }
  if (!localState) await readDatabase();
  const state = structuredClone(localState);
  const result = update(state);
  saveFile(state);
  localState = state;
  return result;
}
