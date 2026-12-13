const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const m = require('mongoose');
const load = p => require('./src/' + p + '.ts');
const { actionApprovalService: S } = load('services/actionApproval.service');
const { actionApprovalRepository: R } =
  load('repositories/actionApproval.repository');
const { actionApprovalEventRepository: E } =
  load('repositories/actionApprovalEvent.repository');
const { ActionApproval: A } = load('models/actionApproval.model');
const { ActionApprovalEvent: V } = load('models/actionApprovalEvent.model');
const { authenticateOwner, invalidateAuthorizationContext } =
  load('governance/identityContext');
const { createActionFingerprint } = load('governance/actionFingerprint.policy');
const { AppError } = load('utils/appError');

const mode = process.argv[2];
const P = 'cpis-test-mb009-remote-db-001-r01';
const M = 'governance';
const requesterId = 'cpis-test-mb009-db-001-requester';
const reviewerId = 'cpis-test-mb009-db-001-reviewer';
const fixedAction = 'cpis.verification.noop';
const symbols = ['A', 'B', 'C', 'D', 'E'];
const finalState = { A: 'consumed', B: 'rejected', C: 'cancelled',
  D: 'expired', E: 'expired' };
const histories = {
  A: ['requested', 'approved', 'consumed'],
  B: ['requested', 'rejected'],
  C: ['requested', 'cancelled'],
  D: ['requested', 'expired'],
  E: ['requested', 'approved', 'expired'],
};
const ns = { project: P, module: M };
const cn = ['project_action_approvals', 'project_action_approval_events'];
const shape = { ...ns, action: fixedAction,
  parameters: { empty: {}, items: [1, 'é', null], text: '🌍' } };
const reason = k => 'MB009-REMOTE-DB-001:R01:' + k;
const hash = x => crypto.createHash('sha256').update(x).digest('hex');
const idString = x => String(x);
const hexId = x => typeof x === 'string' && /^[a-f0-9]{24}$/.test(x);
const oid = x => new m.Types.ObjectId(x);
const startsAt = performance.now();
const stopAt = startsAt + 180000;
let stop = false;
let current = 'startup';
let db;
let file;
let pin;
let manifest;
let authUsers = [];
let n = 0;
let groups = 0;
const fixtures = new Map();
const originalEventCreate = E.create;
const originalOwnerId = process.env.CPIS_OWNER_ID;
const originalOwnerKey = process.env.CPIS_OWNER_API_KEY;
const approvalIds = () => [...fixtures.values()].map(x => x.id);
const signal = () => { stop = true; };
const validDate = d => d instanceof Date && Number.isFinite(+d);
const guard = () => {
  if (stop || performance.now() >= stopAt) {
    throw new Error('Run stopped or deadline reached');
  }
};
const ok = x => { assert.ok(x); n++; };
const eq = (x, y) => { assert.equal(x, y); n++; };
const deep = (x, y) => { assert.deepEqual(x, y); n++; };
const deny = async (op, status, code) => {
  await assert.rejects(op, e =>
    e instanceof AppError && e.statusCode === status &&
    (!code || e.code === code));
  n++;
};
const group = async (name, expected, op) => {
  guard();
  current = name;
  const before = n;
  await op();
  assert.equal(n - before, expected, 'Unexpected assertion count');
  groups++;
  console.log(name + ': ' + expected + '/' + expected + ' PASS');
};
const sameKeys = (o, keys) =>
  o && typeof o === 'object' && !Array.isArray(o) &&
  Object.keys(o).sort().join('|') === [...keys].sort().join('|');
function journal(entry) {
  fs.writeSync(file, JSON.stringify(entry) + '\n');
  fs.fsyncSync(file);
}
function verifyWorkspace() {
  const root = '/Users/leonsuarez/Desktop/cpis';
  assert.equal(fs.realpathSync(process.cwd()), root + '/server');
  const git = (...args) => execFileSync('git', ['-C', root, ...args], {
    encoding: 'utf8', env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
  assert.equal(git('rev-parse', '--show-toplevel').trim(), root);
  assert.equal(git('branch', '--show-current').trim(),
    'feature/governance-audit-trail');
  assert.equal(git('rev-parse', 'HEAD').trim(),
    'c7e66f63d41e5829ff50461ea5ed58c0711b270a');
  assert.equal(git('diff', '--cached', '--name-only'), '');
  const types = 'server/src/types/actionApproval.types.ts';
  const service = 'server/src/services/actionApproval.service.ts';
  assert.equal(git('status', '--porcelain', '--untracked-files=all'),
    ' M ' + types + '\n?? ' + service + '\n');
  const f1 = '47bfd7440ff8102f186896b568f8e5699827af437d06964f1e59e5f748ffed21';
  const f2 = '829e728e22d820d31c23fce2b9e4bd2e42a40ce813835f577bffb8a8c9fbe2a7';
  const recovery = '/private/tmp/cpis-MB009-REMOTE-INT-002-02ukh1bs/';
  for (const [file, expected] of [
    [root + '/' + types, f1], [root + '/' + service, f2],
    [root + '/AGENTS.md',
      '213abafeb106e41bb2773f45cb9faa10408dabab8e577759311ef909a2fc1457'],
    [recovery + 'source-F1.ts', f1], [recovery + 'source-F2.ts', f2],
    [recovery + 'destination-F1-original.ts',
      '1ae06f3d7b458e1aca1d65ef6b2ca1aa453039ceb7a549ad0d5ba924194d4ef4'],
  ]) {
    assert.equal(hash(fs.readFileSync(file)), expected);
  }
  assert.equal(process.version, 'v26.13.0');
  assert.equal(require('typescript/package.json').version, '7.0.2');
  assert.equal(m.version, '9.13.2');
}

async function offlineBinding() {
  assert.equal(m.connection.readyState, 0);
  const start = m.startSession;
  const create = R.create;
  const append = E.create;
  const oldId = process.env.CPIS_OWNER_ID;
  const oldKey = process.env.CPIS_OWNER_API_KEY;
  const key = crypto.randomBytes(32).toString('hex');
  const id = oid('000000000000000000000001');
  const sentinel = new Error('Offline audit binding sentinel');
  let context;
  let calls = 0;
  let ended = 0;
  const session = {
    inTransaction: () => true,
    withTransaction: callback => callback(),
    async endSession() { ended++; },
  };
  try {
    process.env.CPIS_OWNER_ID = requesterId;
    process.env.CPIS_OWNER_API_KEY = key;
    context = authenticateOwner(key);
    m.startSession = async () => session;
    R.create = async (data, actual) => {
      assert.equal(actual, session);
      assert.equal(data.actionFingerprint, createActionFingerprint(data));
      return { ...data, _id: id, status: 'pending', createdAt: new Date(0) };
    };
    E.create = async (event, actual) => {
      calls++;
      assert.equal(actual, session);
      assert.equal(actual.inTransaction(), true);
      assert.equal(event.approvalId, id);
      assert.deepEqual(
        [event.action, event.fromStatus, event.toStatus, event.actorId, +event.occurredAt],
        ['action_approval_requested', null, 'pending', requesterId, 0],
      );
      throw sentinel;
    };
    await assert.rejects(() => S.request({
      ...shape, impact: 'medium', reason: 'Offline binding check',
    }, context), err => err === sentinel);
    assert.equal(calls, 1);
    assert.equal(ended, 1);
    console.log('Offline binding gate: 10 assertions PASS');
  } finally {
    m.startSession = start;
    R.create = create;
    E.create = append;
    if (context) invalidateAuthorizationContext(context);
    if (oldId === undefined) delete process.env.CPIS_OWNER_ID;
    else process.env.CPIS_OWNER_ID = oldId;
    if (oldKey === undefined) delete process.env.CPIS_OWNER_API_KEY;
    else process.env.CPIS_OWNER_API_KEY = oldKey;
  }
}

function validateLaunch() {
  assert.ok(mode === 'run' || mode === 'cleanup');
  assert.equal(process.env.CPIS_DB_APPROVED_MODE, mode);
  assert.match(process.env.CPIS_DB_APPROVAL || '', /^MB009-[A-Z0-9-]+$/);
  const t = JSON.parse(process.env.CPIS_DB_TARGET || 'null');
  const enrollment = '/private/tmp/cpis-mb009-local-rs009/target.json';
  const enrollmentFile = fs.lstatSync(enrollment);
  assert.ok(enrollmentFile.isFile() && enrollmentFile.uid === process.getuid() &&
    (enrollmentFile.mode & 0o777) === 0o600);
  assert.deepEqual(t, JSON.parse(fs.readFileSync(enrollment, 'utf8')));
  assert.ok(sameKeys(t, ['label', 'port', 'setName', 'processId',
    'db', 'authDb', 'runner', 'cleaner']));
  assert.match(t.label, /^[a-zA-Z0-9-]{1,64}$/);
  assert.match(t.setName, /^[a-zA-Z0-9_-]{1,64}$/);
  assert.ok(hexId(t.processId));
  assert.equal(t.db, 'cpis');
  assert.ok(t.authDb === 'admin' || t.authDb === 'cpis');
  assert.ok(Number.isInteger(t.port) && t.port > 1024 &&
    t.port <= 65535 && t.port !== 27017);
  for (const user of [t.runner, t.cleaner]) {
    assert.match(user, /^[a-zA-Z0-9_-]{1,64}$/);
  }
  assert.notEqual(t.runner, t.cleaner);

  const secret = process.env.CPIS_DB_URI;
  const u = new URL(secret);
  const user = mode === 'run' ? t.runner : t.cleaner;
  assert.ok(u.protocol === 'mongodb:' &&
    u.hostname === '127.0.0.1' && u.port === String(t.port) &&
    decodeURIComponent(u.username) === user && u.password &&
    (u.pathname === '/' || u.pathname === '/cpis' || u.pathname === '') &&
    !u.search && !u.hash);
  assert.equal(A.collection.name, cn[0]);
  assert.equal(V.collection.name, cn[1]);

  manifest = process.env.CPIS_DB_MANIFEST || '';
  const dir = path.dirname(manifest);
  assert.equal(path.basename(manifest), 'mb009-remote-db-001-r01.jsonl');
  assert.ok(dir.startsWith('/private/tmp/'));
  assert.equal(fs.realpathSync(dir), dir);
  const st = fs.statSync(dir);
  assert.ok(st.isDirectory() && st.uid === process.getuid() &&
    (st.mode & 0o777) === 0o700);
  if (mode === 'run') {
    assert.deepEqual(fs.readdirSync(dir), []);
  } else {
    const item = fs.lstatSync(manifest);
    assert.ok(item.isFile() && item.uid === process.getuid() &&
      (item.mode & 0o777) === 0o600 && item.size <= 65536);
  }
  pin = hash(JSON.stringify([t.label, t.port, t.setName, t.processId, t.db]));
  return { t, user, secret };
}
async function connect({ t, user, secret }) {
  guard();
  await m.connect(secret, {
    dbName: t.db, authSource: t.authDb, replicaSet: t.setName,
    directConnection: true, autoCreate: false, autoIndex: false,
    serverSelectionTimeoutMS: 3000, connectTimeoutMS: 3000,
    socketTimeoutMS: 6000, maxPoolSize: 4,
    readPreference: 'primary', writeConcern: { w: 'majority' },
  });
  db = m.connection.db;
  assert.equal(db.databaseName, 'cpis');
  assert.equal(m.connection.config.autoCreate, false);
  assert.equal(m.connection.config.autoIndex, false);
  const hello = await db.admin().command({ hello: 1 });
  assert.equal(hello.setName, t.setName);
  assert.equal(hello.me, '127.0.0.1:' + t.port);
  assert.equal(idString(hello.topologyVersion?.processId), t.processId);
  assert.deepEqual(hello.hosts, ['127.0.0.1:' + t.port]);
  assert.equal(hello.isWritablePrimary, true);
  assert.ok(hello.maxWireVersion >= 13 &&
    Number.isFinite(hello.logicalSessionTimeoutMinutes) &&
    hello.logicalSessionTimeoutMinutes > 0 && validDate(hello.localTime));

  const info = (await db.admin().command(
    { connectionStatus: 1, showPrivileges: true },
  )).authInfo;
  assert.deepEqual(info.authenticatedUsers, [{ user, db: t.authDb }]);
  const allowed = mode === 'run'
    ? [['find', 'insert', 'update', 'listIndexes'],
       ['find', 'insert', 'listIndexes']]
    : [['find', 'remove', 'listIndexes'], ['find', 'remove', 'listIndexes']];
  const found = [new Set(), new Set()];
  for (const { resource, actions } of info.authenticatedUserPrivileges) {
    const i = cn.indexOf(resource.collection);
    assert.ok(i >= 0 && resource.db === t.db &&
      sameKeys(resource, ['db', 'collection']));
    for (const action of actions) {
      assert.ok(allowed[i].includes(action));
      found[i].add(action);
    }
  }
  for (let i = 0; i < cn.length; i++) {
    assert.deepEqual([...found[i]].sort(), [...allowed[i]].sort());
    const indexes = await db.collection(cn[i]).indexes();
    const keys = indexes.map(x => JSON.stringify(x.key)).sort();
    const expected = i === 0 ? [{ _id: 1 }] :
      [{ _id: 1 }, { approvalId: 1, occurredAt: -1 },
        { project: 1, occurredAt: -1 }];
    assert.deepEqual(keys, expected.map(x => JSON.stringify(x)).sort());
    assert.ok(indexes.every(x => x.expireAfterSeconds === undefined &&
      !x.partialFilterExpression && !x.sparse &&
      (x.name === '_id_' || !x.unique)));
  }
}
const approvals = () => db.collection(cn[0]);
const audits = () => db.collection(cn[1]);
const approval = id => approvals().findOne({ ...ns, _id: id });
const events = id => audits().find({ ...ns, approvalId: id })
  .sort({ _id: 1 }).toArray();
const eventFor = (rows, action) =>
  rows.filter(x => x.action === 'action_approval_' + action);
const auditTuple = e => [e.action, e.fromStatus, e.toStatus,
  e.actorId, e.actionFingerprint, +e.occurredAt, idString(e.approvalId)];
const expectedAudit = (row, action, from, actor, date) =>
  ['action_approval_' + action, from, row.status,
    actor, row.actionFingerprint, +date, idString(row._id)];
const canonicalFixture = row =>
  '{"action":"cpis.verification.noop","expiresAt":' +
  JSON.stringify(row.expiresAt.toISOString()) +
  ',"impact":"medium","module":"governance",' +
  '"parameters":{"empty":{},"items":[1,"é",null],"text":"🌍"},' +
  '"project":"cpis-test-mb009-remote-db-001-r01",' +
  '"requestedBy":"cpis-test-mb009-db-001-requester",' +
  '"requestedByType":"human","version":"v1"}';
const op = async fn => { guard(); const out = await fn(); guard(); return out; };
function contexts() {
  const key = crypto.randomBytes(32).toString('hex');
  process.env.CPIS_OWNER_API_KEY = key;
  for (const actor of [requesterId, reviewerId]) {
    process.env.CPIS_OWNER_ID = actor;
    authUsers.push(authenticateOwner(key));
  }
  return authUsers;
}
async function make(k, requester, expiresInSeconds) {
  guard();
  assert.ok(symbols.includes(k) && !fixtures.has(k) && fixtures.size < 5);
  journal({ kind: 'intent', k });
  const input = { ...shape, impact: 'medium', reason: reason(k) };
  if (expiresInSeconds !== undefined) input.expiresInSeconds = expiresInSeconds;
  const before = Date.now();
  const row = await S.request(input, requester);
  const after = Date.now();
  assert.ok(hexId(idString(row._id)));
  fixtures.set(k, { id: idString(row._id), before, after });
  journal({ kind: 'fixture', k, id: idString(row._id) });
  guard();
  return row._id;
}
async function atExpiration(date) {
  assert.ok(validDate(date));
  for (;;) {
    guard();
    const now = (await db.admin().command({ hello: 1 })).localTime;
    assert.ok(validDate(now));
    if (+now >= +date) return;
    await sleep(Math.max(1, Math.min(1000, +date - +now)));
  }
}
async function run() {
  assert.equal(await approvals().countDocuments(ns), 0);
  assert.equal(await audits().countDocuments(ns), 0);
  file = fs.openSync(manifest, 'wx', 0o600);
  journal({ kind: 'start', task: 'MB009-REMOTE-DB-001', pin, ...ns });
  const [requester, reviewer] = contexts();
  const controlled = new Error('MB009 controlled audit failure');
  let aForwarded = null;
  let rollbackId = null;
  let injected = 0;
  const desc = Object.getOwnPropertyDescriptor(E, 'create');
  assert.ok(desc?.writable && desc.value === originalEventCreate);
  const wrapper = async function(data, session) {
    guard();
    const fixture = idString(data.approvalId);
    if (rollbackId !== null && fixture === rollbackId &&
        data.action === 'action_approval_approved') {
      injected++;
      ok(session.inTransaction());
      const written = await originalEventCreate.call(this, data, session);
      const visible = await audits().findOne({
        ...ns, _id: written._id, approvalId: data.approvalId,
        action: data.action,
      }, { session });
      ok(visible && idString(visible._id) === idString(written._id));
      throw controlled;
    }
    const written = await originalEventCreate.call(this, data, session);
    if (current === 'L01' && data.action === 'action_approval_requested') {
      aForwarded = { eventId: idString(written._id), approvalId: fixture,
        active: session.inTransaction() };
    }
    return written;
  };
  assert.equal(Reflect.set(E, 'create', wrapper), true);
  assert.equal(E.create, wrapper);

  let a, b, c, d, e, approvedA, expirationE;
  try {
    // Start the two minimum-duration fixtures before the other checks.
    d = await make('D', requester, 60);
    e = await make('E', requester, 60);
    expirationE = await op(() => S.approve(e, reviewer));
    await group('L01', 10, async () => {
      a = await make('A', requester);
      const row = await approval(a);
      ok(row);
      eq(idString(row._id), idString(a));
      deep([row.requestedBy, row.requestedByType], [requesterId, 'human']);
      deep([row.project, row.module, row.action], [P, M, fixedAction]);
      eq(row.status, 'pending');
      const { before, after } = fixtures.get('A');
      ok(validDate(row.expiresAt) && +row.expiresAt >= before + 900000 &&
        +row.expiresAt <= after + 900000);
      deep(row.parameters, shape.parameters);
      ok(/^v1:[a-f0-9]{64}$/.test(row.actionFingerprint));
      const history = await events(a);
      eq(history.length, 1);
      deep(auditTuple(history[0]),
        expectedAudit(row, 'requested', null, requesterId, row.createdAt));
      // Runtime proof that the service used this wrapper and real insert.
      assert.deepEqual(aForwarded, { eventId: idString(history[0]._id),
        approvalId: idString(a), active: true });
    });
    await group('L02', 8, async () => {
      const prior = await approval(a);
      await op(() => S.approve(a, reviewer));
      approvedA = await approval(a);
      eq(approvedA.status, 'approved');
      eq(approvedA.approvedBy, reviewerId);
      ok(validDate(approvedA.approvedAt));
      eq(approvedA.actionFingerprint, prior.actionFingerprint);
      const history = await events(a);
      const matched = eventFor(history, 'approved');
      eq(matched.length, 1);
      deep(auditTuple(matched[0]).slice(0, 5),
        ['action_approval_approved', 'pending', 'approved',
          reviewerId, approvedA.actionFingerprint]);
      deep(auditTuple(matched[0]).slice(5), [+approvedA.approvedAt, idString(a)]);
      eq(history.length, 2);
    });
    await group('L05', 8, async () => {
      const history = await events(a);
      const matching = await R.findById(a, [{ level: 'project', project: P }]);
      eq(idString(matching?._id), idString(a));
      eq(await R.findById(a, [{ level: 'project', project: P + '-other' }]), null);
      eq(approvedA.actionFingerprint, 'v1:' + hash(canonicalFixture(approvedA)));
      eq(approvedA.actionFingerprint, createActionFingerprint(approvedA));
      await deny(() => op(() => S.consume(a,
        { ...shape, parameters: { different: true } }, requester)), 409);
      await deny(() => op(() => S.consume(a,
        { ...shape, module: 'other' }, requester)), 409);
      deep(await approval(a), approvedA);
      deep(await events(a), history);
    });
    await group('L04', 8, async () => {
      const shots = await Promise.allSettled([
        op(() => S.consume(a, shape, requester)),
        op(() => S.consume(a, shape, requester)),
      ]);
      const wins = shots.filter(x => x.status === 'fulfilled');
      const losses = shots.filter(x => x.status === 'rejected');
      eq(wins.length, 1);
      eq(losses.length, 1);
      ok(losses[0].reason instanceof AppError && losses[0].reason.statusCode === 409);
      const row = await approval(a);
      eq(row.status, 'consumed');
      const history = await events(a);
      const matched = eventFor(history, 'consumed');
      eq(matched.length, 1);
      deep(auditTuple(matched[0]), expectedAudit(
        wins[0].value, 'consumed', 'approved', requesterId, row.consumedAt));
      await deny(() => op(() => S.consume(a, shape, requester)), 409);
      deep(await events(a), history);
    });
    c = await make('C', requester);
    await group('L06', 6, async () => {
      const before = await approval(c);
      const history = await events(c);
      assert.ok(aForwarded?.active && E.create === wrapper);
      rollbackId = idString(c);
      try {
        await assert.rejects(() => op(() => S.approve(c, reviewer)),
          err => err === controlled);
        n++;
      } finally {
        rollbackId = null;
      }
      eq(injected, 1);
      deep(await approval(c), before);
      deep(await events(c), history);
    });
    await group('L03', 6, async () => {
      b = await make('B', requester);
      for (const [id, method, status, field] of [
        [b, 'reject', 'rejected', 'rejectedAt'],
        [c, 'cancel', 'cancelled', 'cancelledAt'],
      ]) {
        await op(() => S[method](id, reviewer));
        const row = await approval(id);
        deep([row.status, row[status + 'By']], [status, reviewerId]);
        const matched = eventFor(await events(id), status);
        eq(matched.length, 1);
        deep(auditTuple(matched[0]),
          expectedAudit(row, status, 'pending', reviewerId, row[field]));
      }
    });
    await group('L07', 10, async () => {
      const pendingD = await approval(d);
      for (const [id, before, call, actor, deniedAction] of [
        [d, pendingD, () => S.approve(d, reviewer), reviewerId, 'approved'],
        [e, expirationE, () => S.consume(e, shape, requester), requesterId, 'consumed'],
      ]) {
        const prior = await events(id);
        await atExpiration(before.expiresAt);
        await deny(() => op(call), 409, 'ACTION_APPROVAL_STATE_CONFLICT');
        const row = await approval(id);
        eq(row.status, 'expired');
        const history = await events(id);
        const matched = eventFor(history, 'expired');
        eq(matched.length, 1);
        deep(auditTuple(matched[0]),
          expectedAudit(row, 'expired', before.status, actor, row.updatedAt));
        deep(history.filter(x => x.action === 'action_approval_' + deniedAction),
          prior.filter(x => x.action === 'action_approval_' + deniedAction));
      }
    });

    guard();
    const records = await approvals().find(ns).toArray();
    const eventRows = await audits().find(ns).toArray();
    assert.equal(fixtures.size, 5);
    assert.equal(records.length, 5);
    assert.equal(eventRows.length, 12);
    const owners = symbols.map(k => {
      const id = fixtures.get(k).id;
      const row = records.find(x => idString(x._id) === id);
      assert.ok(row && row.reason === reason(k) &&
        row.requestedBy === requesterId && row.requestedByType === 'human' &&
        row.action === fixedAction && row.status === finalState[k] &&
        /^v1:[a-f0-9]{64}$/.test(row.actionFingerprint));
      const list = eventRows.filter(x => idString(x.approvalId) === id);
      assert.deepEqual(list.map(x => x.action).sort(),
        histories[k].map(x => 'action_approval_' + x).sort());
      assert.ok(list.every(x => x.actionFingerprint === row.actionFingerprint &&
        [requesterId, reviewerId].includes(x.actorId)));
      return { k, id, fingerprint: row.actionFingerprint,
        events: list.map(x => ({ id: idString(x._id), action: x.action,
          actor: x.actorId })) };
    });
    assert.equal(approvalIds().length, 5);
    assert.equal(n, 56);
    assert.equal(groups, 7);
    guard();
    journal({ kind: 'complete', pin, owners });
    console.log('Functional total: 7 groups, 56/56 PASS');
  } finally {
    E.create = originalEventCreate;
    assert.equal(E.create, originalEventCreate);
  }
}

function readManifest() {
  const entries = fs.readFileSync(manifest, 'utf8').trimEnd()
    .split('\n').map(line => JSON.parse(line));
  const [start] = entries;
  const done = entries.at(-1);
  assert.deepEqual(start, { kind: 'start', task: 'MB009-REMOTE-DB-001',
    pin, ...ns });
  assert.ok(done.kind === 'complete' && done.pin === pin &&
    Array.isArray(done.owners));
  assert.equal(entries.length, 12);
  assert.deepEqual(done.owners.map(x => x.k), symbols);
  const recorded = new Map();
  for (let i = 1; i < entries.length - 1; i += 2) {
    const intent = entries[i], observed = entries[i + 1];
    assert.ok(intent.kind === 'intent' && observed.kind === 'fixture' &&
      intent.k === observed.k && symbols.includes(intent.k) &&
      !recorded.has(intent.k) && hexId(observed.id));
    recorded.set(intent.k, observed.id);
  }
  const allIds = new Set();
  for (const { k, id, fingerprint, events: list } of done.owners) {
    assert.ok(hexId(id) && recorded.get(k) === id && !allIds.has(id) &&
      /^v1:[a-f0-9]{64}$/.test(fingerprint) && Array.isArray(list));
    allIds.add(id);
    assert.deepEqual(list.map(x => x.action).sort(),
      histories[k].map(x => 'action_approval_' + x).sort());
    for (const item of list) {
      assert.ok(hexId(item.id) && !allIds.has(item.id) &&
        [requesterId, reviewerId].includes(item.actor));
      allIds.add(item.id);
    }
  }
  assert.equal(allIds.size, 17);
  return done.owners;
}

async function cleanup() {
  const owners = readManifest();
  const approvalFilters = owners.map(x => ({ ...ns, _id: oid(x.id),
    reason: reason(x.k), requestedBy: requesterId, requestedByType: 'human',
    action: fixedAction, status: finalState[x.k], actionFingerprint: x.fingerprint }));
  const eventFilters = owners.flatMap(x => x.events.map(y => ({ ...ns,
    _id: oid(y.id), approvalId: oid(x.id), action: y.action,
    actorId: y.actor, actionFingerprint: x.fingerprint })));
  const session = await m.startSession();
  try {
    await group('L08', 4, async () => {
      const deleted = await session.withTransaction(async () => {
        guard();
        const options = { session };
        // Verify exact current ownership and no unexpected records
        // before making any deletion in this transaction.
        assert.equal(await approvals().countDocuments(ns, options), 5);
        assert.equal(await audits().countDocuments(ns, options), 12);
        for (const filter of approvalFilters) {
          assert.ok(await approvals().findOne(filter, options));
        }
        for (const filter of eventFilters) {
          assert.ok(await audits().findOne(filter, options));
        }
        let eventCount = 0;
        let approvalCount = 0;
        for (const filter of eventFilters) {
          guard();
          const r = await audits().deleteOne(filter, options);
          assert.equal(r.deletedCount, 1);
          eventCount += r.deletedCount;
        }
        for (const filter of approvalFilters) {
          guard();
          const r = await approvals().deleteOne(filter, options);
          assert.equal(r.deletedCount, 1);
          approvalCount += r.deletedCount;
        }
        return { eventCount, approvalCount };
      }, { readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' }, maxCommitTimeMS: 6000 });
      eq(deleted.eventCount, 12);
      eq(deleted.approvalCount, 5);
      eq(await approvals().countDocuments(ns), 0);
      eq(await audits().countDocuments(ns), 0);
    });
  } finally {
    await session.endSession();
  }
  console.log('Cleanup total: 1 group, 4/4 PASS');
}

process.on('SIGINT', signal);
process.on('SIGTERM', signal);
// Driver callback retries have a 120 s window in the installed driver.
// Stop admitting new operations after 180 s and cap the process at
// 315 s. A forced exit leaves a potentially unknown commit outcome.
const watchdog = setTimeout(() => {
  console.error('Hard deadline. Reconcile manifest and database before any retry.');
  process.exit(124);
}, 315000);

(async () => {
  try {
    verifyWorkspace();
    if (mode === 'offline-check') {
      current = 'offline binding';
      await offlineBinding();
      return;
    }
    const launch = validateLaunch();
    if (mode === 'run') await offlineBinding();
    // Validate a cleanup manifest even before connecting.
    if (mode === 'cleanup') readManifest();
    await connect(launch);
    if (mode === 'run') await run();
    else await cleanup();
  } catch (err) {
    process.exitCode = 1;
    const unknown = err?.hasErrorLabel?.('UnknownTransactionCommitResult') === true;
    const numericCode = Number.isInteger(err?.code) ? ' mongoCode=' + err.code : '';
    console.error(current + ': STOP; passed=' + n + '; groups=' + groups +
      '; unknownCommit=' + unknown + numericCode +
      '; retain manifest; reconcile before retry or cleanup');
  } finally {
    try {
      E.create = originalEventCreate;
      for (const context of authUsers) invalidateAuthorizationContext(context);
      if (originalOwnerId === undefined) delete process.env.CPIS_OWNER_ID;
      else process.env.CPIS_OWNER_ID = originalOwnerId;
      if (originalOwnerKey === undefined) delete process.env.CPIS_OWNER_API_KEY;
      else process.env.CPIS_OWNER_API_KEY = originalOwnerKey;
      if (file !== undefined) fs.closeSync(file);
    } finally {
      try { await m.disconnect(); }
      catch { process.exitCode = 1; console.error('Disconnect failed'); }
      finally {
        clearTimeout(watchdog);
        process.off('SIGINT', signal);
        process.off('SIGTERM', signal);
      }
    }
  }
})().catch(() => {
  process.exitCode = 1;
  console.error('Harness failed during finalization');
});
