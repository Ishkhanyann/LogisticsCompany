import { createHash, generateKeyPairSync, randomBytes, scryptSync, sign, timingSafeEqual, verify } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { calculateRates, custodyTracking, origins, roleLabels, sampleTracking, stagePlace } from '../shared/domain.js';

export const demoPassword = 'TraceAM2026!';
const databaseFile = resolve(process.env.TRACEAM_DB || '.data/traceam.json');
const genesis = '0'.repeat(64);
export const hash = (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const identifier = () => randomBytes(12).toString('hex');

export function account(name, email, password, role) {
  const salt = randomBytes(16).toString('hex');
  const keys = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return { id: identifier(), name, email, role, salt, passwordHash: scryptSync(password, salt, 64).toString('hex'), ...keys, blocked: false };
}

export function checkPassword(user, password) {
  if (!user || typeof password !== 'string' || password.length > 200) return false;
  return timingSafeEqual(scryptSync(password, user.salt, 64), Buffer.from(user.passwordHash, 'hex'));
}

export function signTransfer(payload, user) {
  return {
    userId: user.id,
    name: user.name,
    role: user.role,
    publicKey: user.publicKey,
    signature: sign(null, Buffer.from(JSON.stringify(payload)), user.privateKey).toString('base64'),
  };
}

function documentManifest(shipment) {
  return Object.fromEntries(Object.entries(shipment.docs).map(([key, value]) => [key, value.digest]));
}

export function transferPayload(shipment, stage, coords, note = '', time = new Date().toISOString()) {
  return {
    batchId: shipment.batchId,
    previousHash: shipment.events.at(-1)?.hash ?? genesis,
    stage, coords, time, note,
    productHash: shipment.productHash,
    documents: documentManifest(shipment),
    measuredWeight: shipment.measuredAtStage === shipment.stage ? shipment.measuredWeight ?? null : null,
  };
}

export function appendEvent(shipment, payload, signatures, holderId, timestamp = new Date().toISOString()) {
  const block = { height: shipment.events.length + 1, payload, signatures, timestamp, holderId };
  shipment.events.push({ ...block, hash: hash(block) });
  shipment.stage = payload.stage;
  shipment.holderId = holderId;
  shipment.pending = null;
}

export function verifyLedger(shipment) {
  let previousHash = genesis;
  const last = shipment.events.at(-1);
  return last && shipment.events.length === shipment.stage + 1
    && shipment.holderId === last.holderId && shipment.productHash === hash(shipment.data)
    && shipment.events.every(({ hash: eventHash, ...block }, index) => {
      const { payload, signatures, height } = block;
      const valid = height === index + 1 && payload.stage === index && payload.previousHash === previousHash
        && payload.productHash === shipment.productHash && payload.batchId === shipment.batchId
        && signatures.length === (index === 0 ? 1 : 2) && new Set(signatures.map((item) => item.userId)).size === signatures.length
        && hash(block) === eventHash
        && signatures.every((item) => {
          try { return verify(null, Buffer.from(JSON.stringify(payload)), item.publicKey, Buffer.from(item.signature, 'base64')); }
          catch { return false; }
        });
      previousHash = eventHash;
      return valid;
    });
}

export function uploadedDocument(file) {
  return { name: file.originalname, type: file.mimetype, content: file.buffer.toString('base64'), digest: createHash('sha256').update(file.buffer).digest('hex') };
}

export function makeShipment(data, user, tariff, docs, number = 'TRC-AM-' + randomBytes(5).toString('hex').toUpperCase(), date = new Date().toISOString()) {
  const batchId = 'BAT-' + randomBytes(5).toString('hex').toUpperCase();
  const shipment = {
    number, batchId, ownerId: user.id, data, productHash: hash(data), origin: tariff.place,
    createdAt: date, tokenId: identifier(), events: [], docs, issue: null, customs: null, pending: null,
    amount: calculateRates(tariff, data)[0].price, paidAt: null, cancelled: false,
  };
  const payload = transferPayload(shipment, 0, stagePlace(0, shipment.origin).coords, '', date);
  appendEvent(shipment, payload, [signTransfer(payload, user)], user.id, date);
  return shipment;
}

function seed() {
  const users = Object.keys(roleLabels).map((role) => account(roleLabels[role], role + '@trace.am', demoPassword, role));
  const get = (role) => users.find((user) => user.role === role);
  const example = {
    senderName: 'NordWerk GmbH', senderEmail: 'shipping@example.test', senderAddress: 'Hamburg, Germany', senderPhone: '+49 40 555 0123',
    recipientName: 'Անի Սարգսյան', recipientEmail: 'customer@trace.am', recipientAddress: 'Երևան, Հայաստան', recipientPhone: '+374 10 555 123',
    product: 'Կերամիկական սպասք', description: 'Կերամիկական բաժակների հավաքածու, փխրուն բեռ',
    quantity: 12, value: 52000, origin: 'DE', weight: 4.5, length: 38, width: 30, height: 24, terms: 'prepaid',
  };
  const docs = Object.fromEntries([
    ['invoice', 'Commercial invoice'], ['waybill', 'Waybill'], ['paymentProof', 'Payment reference'],
  ].map(([key, name]) => [key, uploadedDocument({
    originalname: name + '.txt', mimetype: 'text/plain', buffer: Buffer.from(name + ' — TraceAM educational sample'),
  })]));
  const manufacturer = get('manufacturer');
  const reference = new Date();
  const dateAt = (offset) => new Date(reference.getTime() - offset * 3600000).toISOString();
  const sample = makeShipment(example, get('customer'), origins[0], docs, sampleTracking, dateAt(42));
  [get('operator'), get('warehouse'), get('operator')].forEach((receiver, index) => {
    const stage = index + 1;
    const from = users.find((user) => user.id === sample.holderId);
    const payload = transferPayload(sample, stage, stagePlace(stage, sample.origin).coords, '', dateAt(38 - index * 15));
    appendEvent(sample, payload, [signTransfer(payload, from), signTransfer(payload, receiver)], receiver.id, payload.time);
  });
  sample.paidAt = dateAt(37);
  const demo = makeShipment({ ...example, product: 'Ապակե տարաներ', description: 'Փորձնական խմբաքանակ՝ QR փոխանցումը ցուցադրելու համար' }, manufacturer, origins[0], docs, custodyTracking, dateAt(12));
  const payload = transferPayload(demo, 1, stagePlace(1, demo.origin).coords);
  demo.pending = { id: identifier(), payload, first: signTransfer(payload, manufacturer) };
  const held = makeShipment({ ...example, product: 'Տեքստիլ պարագաներ', description: 'Բամբակյա գործվածքների խմբաքանակ' }, get('customer'), origins[0], docs, 'TRC-AM-10484', dateAt(70));
  [get('operator'), get('warehouse'), get('operator'), get('warehouse'), get('operator'), get('customs')].forEach((receiver, index) => {
    const stage = index + 1;
    const from = users.find((user) => user.id === held.holderId);
    const event = transferPayload(held, stage, stagePlace(stage, held.origin).coords, '', dateAt(67 - index * 10));
    appendEvent(held, event, [signTransfer(event, from), signTransfer(event, receiver)], receiver.id, event.time);
  });
  held.issue = {
    title: 'Անհրաժեշտ է ծագման հավաստագիր',
    cause: 'Մաքսային մասնագետը փաստաթղթերի փաթեթում չի գտել ապրանքի ծագման հավաստագիրը։',
    next: 'Անձնական էջում կցեք ծագման հավաստագիրը կամ դիմեք ուղարկողին այն ստանալու համար։',
    time: dateAt(12), resolvedAt: null,
  };
  return { users, shipments: [sample, demo, held], tariffs: origins };
}

function save(data) {
  mkdirSync(dirname(databaseFile), { recursive: true });
  const temporary = databaseFile + '.tmp';
  writeFileSync(temporary, JSON.stringify(data, null, 2), { mode: 0o600 });
  renameSync(temporary, databaseFile);
}

export let db;
if (existsSync(databaseFile)) {
  db = JSON.parse(readFileSync(databaseFile, 'utf8'));
} else {
  db = seed();
  save(db);
}

export function change(update) {
  const next = structuredClone(db);
  const result = update(next);
  save(next);
  db = next;
  return result;
}
