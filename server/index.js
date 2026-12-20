import express from 'express';
import multer from 'multer';
import { randomBytes } from 'node:crypto';
import { calculateRates, custodyTracking, demoEmail, documentLabels, paymentTerms, roleLabels, sampleTracking, shipmentFields, stagePlace, stages, supportedOrigins } from '../shared/domain.js';
import { change, getDemoStore, isolatedDemoStore, primaryStore, readDatabase } from './database.js';
import { acceptsDemoLogin, account, appendEvent, checkPassword, demoPassword, hash, hosted, makeShipment, signTransfer, transferPayload, uploadedDocument, verifyLedger } from './store.js';

const app = express();
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: hosted || process.env.TRACEAM_HTTPS === '1' };
const demoNumbers = [sampleTracking, custodyTracking, 'TRC-AM-10484'];
const demoRoles = Object.keys(roleLabels);
const approvers = ['supervisor', 'admin'];
const privateDocuments = { ...documentLabels, identity: 'Ինքնությունը հաստատող փաստաթուղթ' };
const upload = multer({
  storage: multer.memoryStorage(), limits: { files: 6, fileSize: 3 * 1024 * 1024, fields: 30, fieldSize: 4000 },
  fileFilter: (_req, file, done) => {
    if (!Object.hasOwn(privateDocuments, file.fieldname) || !['application/pdf', 'image/png', 'image/jpeg', 'text/plain'].includes(file.mimetype)) {
      return done(new HttpError(400, 'Կցեք PDF, JPG, PNG կամ TXT փաստաթուղթ։'));
    }
    done(null, true);
  },
});

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const ensure = (condition, message, status = 400) => {
  if (!condition) throw new HttpError(status, message);
};
const visibleUser = ({ id, email, name, role, blocked }) => ({ id, email, name, role, blocked });
const field = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const staff = (user) => user && !['customer', 'manufacturer'].includes(user.role);
const owned = (shipment, user) => user && (shipment.ownerId === user.id || !hosted && shipment.data.recipientEmail === user.email);
const canSeeDetails = (shipment, user) => owned(shipment, user) || staff(user);
const hasOpenIssue = (shipment) => shipment.issue && !shipment.issue.resolvedAt;
const inCustomsQueue = (shipment) => !shipment.cancelled &&
  (stages[shipment.stage].role === 'customs' ||
    (shipment.pending && stages[shipment.pending.payload.stage].role === 'customs'));

function findShipment(source, query = '') {
  const upper = query.trim().toUpperCase();
  const shipment = source.shipments.find((item) => [item.number, item.batchId].includes(upper));
  ensure(shipment, 'Այս համարով առաքում չի գտնվել։ Ստուգեք մուտքագրված տվյալները։', 404);
  return shipment;
}

function access(req, roles) {
  ensure(req.user, 'Շարունակելու համար մուտք գործեք։', 401);
  ensure(!roles || roles.includes(req.user.role), 'Այս գործողությունը հասանելի չէ ձեր դերին։', 403);
}

function activeUser(state, sessionKey) {
  const session = state.sessions[sessionKey];
  if (session?.expires > Date.now()) return state.users.find((user) => user.id === session.userId && !user.blocked);
}

function mutate(req, update) {
  return change((state) => {
    req.db = state;
    req.user = activeUser(state, req.sessionKey);
    return update(state);
  }, req.store);
}

function newSession(req, state, user) {
  const id = (req.store === isolatedDemoStore ? 'demo.' : '') + randomBytes(32).toString('hex');
  const now = Date.now();
  for (const [key, session] of Object.entries(state.sessions)) if (session.expires <= now) delete state.sessions[key];
  for (const [key, attempt] of Object.entries(state.attempts)) if (attempt.until <= now) delete state.attempts[key];
  delete state.sessions[req.sessionKey];
  state.sessions[hash(id)] = { userId: user.id, expires: now + 12 * 3600000 };
  return { id, user: visibleUser(user) };
}

function availableActions(shipment, { db, user }) {
  const next = stages[shipment.stage + 1];
  if (!user || !next || shipment.cancelled || hasOpenIssue(shipment)) return { dispatch: false, receive: false };
  const holder = db.users.find((account) => account.id === shipment.holderId);
  const expectedHolderRole = stages[shipment.stage].role;
  const holderUnavailable = !holder || holder.blocked || (expectedHolderRole && holder.role !== expectedHolderRole);
  const internal = next.role === expectedHolderRole;
  const weighed = expectedHolderRole !== 'warehouse' || shipment.measuredAtStage === shipment.stage;
  return {
    dispatch: !shipment.pending && weighed && (internal || holderUnavailable ? approvers.includes(user.role) : shipment.holderId === user.id),
    receive: Boolean(shipment.pending && shipment.pending.first.userId !== user.id && user.role === next.role),
  };
}

function viewShipment(shipment, req, includeDetails = false) {
  const { db, user } = req;
  const events = shipment.events.map(({ height, hash, payload, timestamp, signatures }) => ({
    height, hash, stage: payload.stage, coords: payload.coords, time: timestamp, proposedAt: payload.time,
    signatures: signatures.map((item) => ({ role: item.role, ...(includeDetails ? { name: item.name } : {}) })),
    ...(includeDetails ? { note: payload.note, measuredWeight: payload.measuredWeight } : {}),
  }));
  const { product, description, quantity, origin, weight, length, width, height } = shipment.data;
  const packet = {
    number: shipment.number, batchId: shipment.batchId, stage: shipment.stage, origin: shipment.origin,
    product, description, quantity, originCode: origin, weight, length, width, height,
    events, issue: shipment.issue, cancelled: shipment.cancelled, verified: verifyLedger(shipment),
    tokenId: shipment.tokenId, productHash: shipment.productHash, createdAt: shipment.createdAt,
  };
  if (!includeDetails) return packet;
  return {
    ...packet, data: shipment.data, amount: shipment.amount, paidAt: shipment.paidAt,
    docs: Object.fromEntries(Object.entries(shipment.docs).map(([key, value]) => [key, { name: value.name, digest: value.digest }])),
    customs: shipment.customs, measuredWeight: shipment.measuredWeight,
    needsCustomsClearance: inCustomsQueue(shipment),
    holder: stages[shipment.stage].role ?? db.users.find((user) => user.id === shipment.holderId)?.role,
    pending: shipment.pending && { id: shipment.pending.id, stage: shipment.pending.payload.stage, coords: shipment.pending.payload.coords, role: shipment.pending.first.role, time: shipment.pending.payload.time },
    actions: availableActions(shipment, req),
    canCancel: shipment.ownerId === user.id && shipment.stage === 0 && !shipment.pending && !shipment.cancelled,
    canPay: owned(shipment, user) && !shipment.paidAt && !shipment.cancelled,
    canUpload: owned(shipment, user) || ['admin', 'customs', 'operator'].includes(user.role),
    canWithdraw: Boolean(shipment.pending && (shipment.pending.first.userId === user.id || approvers.includes(user.role))),
  };
}

function readParcel(db, source) {
  const tariff = db.tariffs.find((item) => item.code === source.origin && !item.blocked);
  const measurements = Object.fromEntries(['weight', 'length', 'width', 'height'].map((key) => [key, Number(source[key])]));
  ensure(tariff && Object.values(measurements).every((value) => Number.isFinite(value) && value > 0 && value <= 1000), 'Ստուգեք երկիրը, քաշը և չափերը։');
  return { tariff, measurements };
}

function getUploads(files) {
  ensure(!hosted || files.reduce((bytes, file) => bytes + file.size, 0) <= 4 * 1024 * 1024, 'Կցորդների ընդհանուր չափը չպետք է գերազանցի 4 ՄԲ։', 413);
  const results = {};
  for (const file of files) {
    ensure(!results[file.fieldname], 'Յուրաքանչյուր տեսակի համար կցեք մեկ փաստաթուղթ։');
    results[file.fieldname] = uploadedDocument(file);
  }
  return results;
}

app.disable('x-powered-by');
if (hosted) app.set('trust proxy', 1);
app.use('/api', express.json({ limit: '64kb' }), (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  const id = /(?:^|;\s*)trace_session=((?:demo\.)?[a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  req.sessionKey = id && hash(id);
  req.store = id?.startsWith('demo.') ? isolatedDemoStore : primaryStore;
  req.body ??= {};
  next();
});

app.get('/api/demo', async (_req, res) => {
  const { users } = await readDatabase(await getDemoStore());
  const roles = users.filter((user) => !user.blocked && acceptsDemoLogin(user)).map((user) => user.role);
  res.json({ password: demoPassword, roles });
});

app.post('/api/login', async (req, res) => {
  const email = field(req.body.email).toLowerCase();
  const demoLogin = req.body.password === demoPassword && demoRoles.some((role) => demoEmail(role) === email);
  req.store = demoLogin ? await getDemoStore() : primaryStore;
  const key = hash([req.ip, email]);
  const session = await mutate(req, (draft) => {
    const now = Date.now();
    const entry = draft.attempts[key];
    ensure(!entry || entry.until <= now || entry.count < 12, 'Չափազանց շատ փորձեր։ Փորձեք մի փոքր ուշ։', 429);
    const user = draft.users.find((item) => item.email === email);
    if (!checkPassword(user, req.body.password) || user.blocked) {
      for (const [key, attempt] of Object.entries(draft.attempts)) if (attempt.until <= now) delete draft.attempts[key];
      const until = entry?.until > now ? entry.until : now + 600000;
      draft.attempts[key] = { count: until === entry?.until ? entry.count + 1 : 1, until };
      return null;
    }
    delete draft.attempts[key];
    return newSession(req, draft, user);
  });
  ensure(session, 'Ստուգեք էլ․ հասցեն և գաղտնաբառը։', 401);
  res.cookie('trace_session', session.id, { ...cookieOptions, maxAge: 12 * 3600000 }).json(session.user);
});
app.post('/api/register', async (req, res) => {
  req.store = primaryStore;
  const name = field(req.body.name, 100);
  const email = field(req.body.email).toLowerCase();
  const { password } = req.body;
  ensure(name && emailPattern.test(email) && typeof password === 'string' && password.length >= 8 && password.length <= 200, 'Նշեք ճիշտ էլ․ հասցե և առնվազն 8 նիշով գաղտնաբառ։');
  const session = await mutate(req, (draft) => {
    ensure(!draft.users.some((user) => user.email === email), 'Այս էլ․ հասցեն արդեն գրանցված է։', 409);
    const user = account(name, email, password, 'customer');
    draft.users.push(user);
    return newSession(req, draft, user);
  });
  res.cookie('trace_session', session.id, { ...cookieOptions, maxAge: 12 * 3600000 }).status(201).json(session.user);
});
app.use('/api', async (req, _res, next) => {
  req.db = await readDatabase(req.store);
  req.user = activeUser(req.db, req.sessionKey);
  next();
});
app.get('/api/me', (req, res) => res.json(req.user ? visibleUser(req.user) : null));
app.post('/api/logout', async (req, res) => {
  if (req.sessionKey) await mutate(req, (draft) => { delete draft.sessions[req.sessionKey]; });
  res.clearCookie('trace_session', cookieOptions);
  res.json(null);
});

app.get('/api/rates', (req, res) => res.json(req.db.tariffs.filter((tariff) => !tariff.blocked).map(({ code, label }) => ({ code, label }))));
app.post('/api/quote', (req, res) => {
  const { tariff, measurements } = readParcel(req.db, req.body);
  res.json(calculateRates(tariff, measurements));
});
app.get('/api/track/:number', (req, res) => {
  if (!req.user) ensure(demoNumbers.includes(req.params.number.toUpperCase()), 'Իրական առաքումներին հետևելու համար մուտք գործեք։', 401);
  const shipment = findShipment(req.db, req.params.number);
  res.json(viewShipment(shipment, req));
});
app.get('/api/shipments', (req, res) => {
  access(req);
  const shipments = req.db.shipments.filter((item) => req.user.role === 'customs'
    ? inCustomsQueue(item)
    : staff(req.user) || owned(item, req.user));
  res.json(shipments.map((item) => viewShipment(item, req, true)));
});
app.post('/api/shipments', (req, _res, next) => { access(req, ['customer', 'manufacturer']); next(); }, upload.any(), async (req, res) => {
  const { measurements } = readParcel(req.db, req.body);
  const data = {};
  for (const group of shipmentFields) {
    for (const [name, _label, type] of group.fields) {
      const value = name in measurements ? measurements[name] : type === 'number' ? Number(req.body[name]) : field(req.body[name], 600);
      const valid = name in measurements || (type === 'number'
        ? Number.isFinite(value) && value >= (name === 'value' ? 0 : 1) && value <= 1000000000
        : Boolean(value));
      ensure(valid, 'Լրացրեք առաքման պարտադիր դաշտերը։');
      if (type === 'email') ensure(emailPattern.test(value), 'Ստուգեք ուղարկողի և ստացողի էլ․ հասցեները։');
      data[name] = type === 'email' ? value.toLowerCase() : value;
    }
  }
  ensure(Number.isInteger(data.quantity) && Object.hasOwn(paymentTerms, data.terms), 'Ստուգեք քանակը և վճարման պայմանները։');
  const docs = getUploads(req.files);
  ensure(docs.invoice && docs.waybill, 'Կցեք առևտրային հաշիվ-ապրանքագիր և բեռնագիր։');
  const shipment = await mutate(req, (draft) => {
    access(req, ['customer', 'manufacturer']);
    const manufacturer = req.user.role === 'manufacturer';
    if (manufacturer) ensure(docs.paymentProof?.content && req.body.paymentConfirmed === 'true',
      'Խմբաքանակը գրանցելու համար կցեք վճարման փաստաթուղթը և հաստատեք վճարումը։');
    const { tariff } = readParcel(draft, req.body);
    const shipment = makeShipment(data, req.user, tariff, docs);
    if (manufacturer) shipment.paidAt = shipment.createdAt;
    draft.shipments.unshift(shipment);
    return shipment;
  });
  res.status(201).json(viewShipment(shipment, req, true));
});
app.get('/api/shipments/:number', (req, res) => {
  access(req);
  const shipment = findShipment(req.db, req.params.number);
  ensure(canSeeDetails(shipment, req.user), 'Այս առաքման տվյալները հասանելի չեն։', 403);
  res.json(viewShipment(shipment, req, true));
});
app.post('/api/shipments/:number/documents', (req, _res, next) => { access(req); next(); }, upload.any(), async (req, res) => {
  const docs = getUploads(req.files);
  ensure(Object.keys(docs).length > 0, 'Ընտրեք փաստաթուղթ։');
  const updated = await mutate(req, (draft) => {
    access(req);
    const item = findShipment(draft, req.params.number);
    ensure(owned(item, req.user) || ['admin', 'customs', 'operator'].includes(req.user.role), 'Փաստաթուղթ կցելու թույլտվություն չունեք։', 403);
    ensure(!item.cancelled && item.stage < 7 && !item.pending, 'Փաստաթղթերի տվյալներն այժմ փոփոխման ենթակա չեն։', 409);
    Object.assign(item.docs, docs);
    item.customs = null;
    return item;
  });
  res.json(viewShipment(updated, req, true));
});
app.get('/api/shipments/:number/documents/:kind', (req, res) => {
  access(req);
  const shipment = findShipment(req.db, req.params.number);
  ensure(canSeeDetails(shipment, req.user), 'Փաստաթուղթը հասանելի չէ։', 403);
  const file = Object.hasOwn(shipment.docs, req.params.kind) && shipment.docs[req.params.kind];
  ensure(file, 'Փաստաթուղթը չի գտնվել։', 404);
  res.attachment(file.name).type(file.type).set('X-Content-Type-Options', 'nosniff').send(Buffer.from(file.content, 'base64'));
});

function updateShipment(req, callback) {
  return mutate(req, (draft) => {
    access(req);
    const shipment = findShipment(draft, req.params.number);
    ensure(canSeeDetails(shipment, req.user), 'Այս առաքման տվյալները հասանելի չեն։', 403);
    ensure(!shipment.cancelled, 'Առաքումը չեղարկված է։', 409);
    callback(shipment);
    return shipment;
  });
}

app.post('/api/shipments/:number/:action', async (req, res) => {
  access(req);
  const action = req.params.action;
  if (action === 'scan') {
    const scanToken = await mutate(req, (draft) => {
      access(req);
      const item = findShipment(draft, req.params.number);
      const actions = availableActions(item, req);
      ensure(actions.dispatch || actions.receive, 'QR փոխանցումը հասանելի չէ ձեր հաշվով։', 403);
      ensure(item.number === field(req.body.code).toUpperCase(), 'QR կոդը չի համապատասխանում ընտրված փաթեթին։');
      const token = randomBytes(18).toString('hex');
      draft.sessions[req.sessionKey].scan = {
        token, number: item.number, stage: item.stage, pendingId: item.pending?.id, expires: Date.now() + 600000,
      };
      return token;
    });
    return res.json({ scanToken });
  }
  const updated = await updateShipment(req, (item) => {
    const { db, user } = req;
    switch (action) {
      case 'dispatch':
      case 'receive': {
        const session = db.sessions[req.sessionKey];
        const scan = session?.scan;
        ensure(scan?.expires > Date.now() && scan.token === req.body.scanToken && scan.number === item.number
          && scan.stage === item.stage && scan.pendingId === item.pending?.id, 'Նախ սկանավորեք փաթեթի QR կոդը։', 409);
        ensure(checkPassword(user, req.body.password), 'Ստորագրությունը հաստատելու համար ստուգեք գաղտնաբառը։', 401);
        ensure(availableActions(item, req)[action], 'Փոխանցումն այս պահին հասանելի չէ։', 409);
        if (action === 'dispatch') {
          ensure(item.stage !== 6 || item.customs?.verified, 'Նախ հաստատեք մաքսային փաստաթղթերը։', 409);
          const coords = req.body.coords ?? stagePlace(item.stage + 1, item.origin).coords;
          ensure(Array.isArray(coords) && coords.length === 2 && coords.every(Number.isFinite) && Math.abs(coords[0]) <= 180 && Math.abs(coords[1]) <= 90, 'Ստուգեք GPS կոորդինատները։');
          const payload = transferPayload(item, item.stage + 1, coords, field(req.body.note));
          item.pending = { id: randomBytes(12).toString('hex'), payload, first: signTransfer(payload, user) };
        } else {
          const { id, payload, first } = item.pending;
          ensure(id === req.body.pendingId, 'Փոխանցումը փոխվել է։ Վերաբացեք QR փոխանցումը։', 409);
          ensure(payload.previousHash === item.events.at(-1).hash, 'Փոխանցման նախորդ գրառումը փոխվել է։', 409);
          appendEvent(item, payload, [first, signTransfer(payload, user)], user.id);
        }
        delete session.scan;
        break;
      }
      case 'pay':
        ensure(owned(item, user), 'Վճարումը կարող է կատարել առաքման հաճախորդը։', 403);
        item.paidAt ??= new Date().toISOString();
        break;
      case 'cancel':
        ensure(item.ownerId === user.id && item.stage === 0 && !item.pending, 'Փոխանցված առաքումը հնարավոր չէ չեղարկել։', 409);
        item.cancelled = true;
        break;
      case 'withdraw':
        ensure(item.pending && (item.pending.first.userId === user.id || approvers.includes(user.role)), 'Այս փոխանցումը չեղարկելու թույլտվություն չունեք։', 403);
        item.pending = null;
        break;
      case 'weigh': {
        access(req, ['warehouse']);
        const weight = Number(req.body.weight);
        const holder = db.users.find((account) => account.id === item.holderId);
        const authorized = item.holderId === user.id || !holder || holder.blocked || holder.role !== user.role;
        ensure(weight > 0 && weight <= 1000 && stages[item.stage].role === 'warehouse' && authorized && !item.pending, 'Մուտքագրեք փաստացի քաշը պահեստում գտնվող փաթեթի համար։');
        item.measuredWeight = weight;
        item.measuredAtStage = item.stage;
        break;
      }
      case 'customs': {
        access(req, ['customs']);
        const checks = ['description', 'value', 'payment', 'origin', 'recipient'];
        const fee = Number(req.body.fee ?? 0);
        ensure(inCustomsQueue(item), 'Փաստաթղթերի ստուգումը հասանելի չէ այս փուլում։', 409);
        ensure(!hasOpenIssue(item), 'Մաքսային ստուգումից առաջ խնդիրը պետք է լուծի վերահսկողը։', 409);
        ensure(item.docs.invoice && item.docs.waybill && (item.docs.paymentProof || item.paidAt)
          && Array.isArray(req.body.checks) && checks.every((key) => req.body.checks.includes(key)), 'Ստուգեք բոլոր տվյալները և վճարման փաստաթուղթը։');
        ensure(Number.isFinite(fee) && fee >= 0 && fee <= 1000000000 && (!fee || req.body.paid === true), 'Գրանցեք մաքսային վճարումը։');
        item.customs = { verified: true, time: new Date().toISOString(), fee, paid: Boolean(req.body.paid) };
        break;
      }
      case 'issue': {
        access(req, ['operator', 'admin', 'supervisor', 'customs', 'courier', 'warehouse']);
        ensure(req.user.role !== 'customs' || inCustomsQueue(item), 'Առաքումը մաքսային հերթում չէ։', 409);
        ensure(!hasOpenIssue(item), 'Առաքումն արդեն ունի բաց խնդիր։', 409);
        const issue = { title: field(req.body.title), cause: field(req.body.cause, 600), next: field(req.body.next, 600) };
        ensure(issue.title && issue.cause && issue.next, 'Նշեք խնդիրը, պատճառը և հաջորդ քայլերը։');
        item.issue = { ...issue, time: new Date().toISOString(), resolvedAt: null };
        break;
      }
      case 'resolve':
        access(req, ['supervisor']);
        ensure(hasOpenIssue(item), 'Բաց խնդիր չի գտնվել։');
        item.issue.resolvedAt = new Date().toISOString();
        break;
      default: throw new HttpError(404, 'Գործողությունը չի գտնվել։');
    }
  });
  res.json(viewShipment(updated, req, true));
});

app.get('/api/admin', (req, res) => {
  access(req, ['admin']);
  res.json({ users: req.db.users.map(visibleUser), tariffs: req.db.tariffs, origins: supportedOrigins.map(({ code, label }) => ({ code, label })) });
});
app.post('/api/admin/users', async (req, res) => {
  access(req, ['admin']);
  const { id, blocked, password } = req.body;
  const name = field(req.body.name, 100);
  const email = field(req.body.email).toLowerCase();
  const role = req.body.role;
  ensure(emailPattern.test(email) && name && typeof role === 'string' && Object.hasOwn(roleLabels, role), 'Ստուգեք օգտատիրոջ տվյալները։');
  const user = await mutate(req, (draft) => {
    access(req, ['admin']);
    const existing = draft.users.find((user) => user.id === id);
    ensure(!id || existing, 'Օգտատերը չի գտնվել։', 404);
    ensure(id !== req.user.id || (!blocked && role === 'admin'), 'Սեփական ադմինիստրատորի հաշիվը չի կարելի ապաակտիվացնել։');
    ensure(!draft.users.some((item) => item.id !== id && item.email === email), 'Այս էլ․ հասցեն արդեն գրանցված է։', 409);
    if (!existing) {
      ensure(typeof password === 'string' && password.length >= 8 && password.length <= 200, 'Գաղտնաբառը պետք է ունենա առնվազն 8 նիշ։');
      const added = account(name, email, password, role);
      draft.users.push(added);
      return added;
    }
    Object.assign(existing, { name, email, role, blocked: Boolean(blocked) });
    return existing;
  });
  res.json(visibleUser(user));
});
app.post('/api/admin/tariffs', async (req, res) => {
  access(req, ['admin']);
  const base = Number(req.body.base);
  const perKg = Number(req.body.perKg);
  ensure([base, perKg].every((rate) => Number.isInteger(rate) && rate >= 0 && rate <= 1000000), 'Մուտքագրեք սակագինը դրամով։');
  const updated = await mutate(req, (draft) => {
    access(req, ['admin']);
    const origin = supportedOrigins.find((item) => item.code === req.body.code);
    let tariff = draft.tariffs.find((item) => item.code === req.body.code);
    ensure(origin, 'Առաքման երկիրը չի գտնվել։', 404);
    if (!tariff) {
      tariff = { code: origin.code, label: origin.label, place: origin.place };
      draft.tariffs.push(tariff);
    }
    return Object.assign(tariff, { base, perKg, blocked: req.body.blocked === true });
  });
  res.json(updated);
});

app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Էջը չի գտնվել։')));
app.use((error, _req, res, _next) => {
  if (!error.status && !(error instanceof multer.MulterError)) console.error(error);
  res.status(error.status || (error instanceof multer.MulterError ? 400 : 500)).json({
    error: error instanceof HttpError ? error.message : error instanceof multer.MulterError ? 'Ստուգեք կցորդների քանակը և չափը (մինչև 3 ՄԲ)։' : 'Չհաջողվեց կատարել գործողությունը։ Փորձեք կրկին։',
  });
});

export default app;
