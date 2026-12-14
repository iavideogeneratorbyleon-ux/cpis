'use strict';
const strict = require('node:assert/strict');
let assertionCalls=0;
const a = new Proxy(strict,{
  apply(target,receiver,args){assertionCalls++;return Reflect.apply(target,receiver,args);},
  get(target,key){
    const method=Reflect.get(target,key);
    return typeof method==='function'?function(...args){assertionCalls++;return Reflect.apply(method,target,args);}:method;
  },
});
const fs = require('node:fs');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {AsyncLocalStorage} = require('node:async_hooks');
const {setTimeout: sleep} = require('node:timers/promises');
const root = '/private/tmp/cpis-mb010-a-rs001';
const work = '/Users/leonsuarez/Desktop/cpis-codex-mb010';
const originalPin = 'be74fcb2a2bf6b2186081ce70487043e5b3cef8d6df2711dd7825df5e23eaec2';
const head = 'bc79baf9f184cbfab3d8292054f6409fb14f82f5';
const refHash = '9f30e718c7b22b124d45f5a887aa9f3b61c652d8b573f54fcddbbfd98a4644fd';
const endpoint = '127.0.0.1:50694';
const ns = {project:'cpis-test-mb010-a-db-r01',module:'governance'};
const shape = {...ns,action:'cpis.verification.noop',parameters:{revision:1}};
const actors = ['mb010-verification-requester','mb010-verification-reviewer'];
const names = ['project_action_approvals','project_action_approval_events'];
const [mode,pin,manifestHash] = process.argv.slice(2);
const modes = ['offline','admission','live','restart','cleanup','post-cleanup'];
const ADMISSION = 180000, CONTAINMENT = 315000, RESERVE = 135000;
const execution = newExecution();
function newExecution(now = () => performance.now(), io = fs) {
  const origin = now();
  return {now, io, origin, deadline:origin + CONTAINMENT, admitted:new Set()};
}
const mongo = require(work+'/server/node_modules/mongoose');
const load = p => require(work+'/server/src/'+p+'.ts');
const S=load('services/actionApproval.service').actionApprovalService;
const R=load('repositories/actionApproval.repository').actionApprovalRepository;
const E=load('repositories/actionApprovalEvent.repository').actionApprovalEventRepository;
const {authenticateOwner,invalidateAuthorizationContext}=load('governance/identityContext');
const {createActionFingerprint}=load('governance/actionFingerprint.policy');
const {AppError}=load('utils/appError');
const {EJSON, ObjectId}=mongo.mongo.BSON;
const normalize = x => EJSON.serialize(x,{relaxed:false});
function encodePair({row,audit}) {
  a.equal(createActionFingerprint(row),row.actionFingerprint);
  const {parameters,...identity}=row;
  return {row:normalize(identity),parameters:JSON.parse(JSON.stringify(parameters)),audit:normalize(audit)};
}
function decodePair({row,parameters,audit}) {
  a.ok(row && !Object.hasOwn(row,'parameters'));
  const decoded={...EJSON.deserialize(row,{relaxed:false}),parameters};
  a.ok(decoded._id instanceof ObjectId && decoded.createdAt instanceof Date);
  a.equal(createActionFingerprint(decoded),decoded.actionFingerprint);
  const events=EJSON.deserialize(audit,{relaxed:false});
  for(const event of events) a.ok(event._id instanceof ObjectId && event.approvalId instanceof ObjectId && event.occurredAt instanceof Date);
  return {row:decoded,audit:events};
}
function approvalPredicate(row) {
  return {_id:row._id,...ns,requestedBy:row.requestedBy,requestedByType:row.requestedByType,
    status:row.status,actionFingerprint:row.actionFingerprint};
}
function eventPredicate(e) {
  return {_id:e._id,...ns,approvalId:e.approvalId,actorId:e.actorId,
    action:e.action,fromStatus:e.fromStatus,toStatus:e.toStatus,
    actionFingerprint:e.actionFingerprint,occurredAt:e.occurredAt};
}
const id = x => String(x);
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const hash = p => sha(fs.readFileSync(p));
const stable = JSON.stringify;
const exec = (p,args) => execFileSync(p,args,{cwd:work,env:{...process.env,LC_ALL:'C',GIT_OPTIONAL_LOCKS:'0'},encoding:'utf8'}).trimEnd();
const git = (...args) => exec('/usr/bin/git',args);
const driverOptions = {directConnection:true,serverSelectionTimeoutMS:3000,
  connectTimeoutMS:3000,socketTimeoutMS:30000,monitorCommands:true};
const conflict = e => e instanceof AppError && e.statusCode===409 &&
  e.code==='ACTION_APPROVAL_STATE_CONFLICT';
const pass = s => console.log(s+' PASS');
const seal = 'complete';
const scope = new AsyncLocalStorage();
let watchdog, removeSignalHandlers;
class DomainHold extends Error {}
function closeAdmission(reason, state=execution) {state.stop ||= reason;}
function evidenceFailure(e, state=execution) {
  closeAdmission('evidence failure',state);
  if(state.evidenceError) return;
  state.evidenceError=e;
  try {state.io.writeSync(2,'Verification evidence failure; pending outcome may be unknown\n');}
  catch {}
}
function evidenceCallback(fn,state=execution) {
  try {return fn();} catch(e){evidenceFailure(e,state);}
}
function record(kind,data={},state=execution) {
  if(state.journal===undefined || state.evidenceError) return;
  evidenceCallback(()=>{
    const buffer=Buffer.from(JSON.stringify({kind,at:new Date().toISOString(),...data})+'\n');
    if(state.io.writeSync(state.journal,buffer)!==buffer.length) throw new Error('Partial journal write');
    state.io.fsyncSync(state.journal);
  },state);
}
const rawUnknown = e => Boolean(e?.hasErrorLabel?.('UnknownTransactionCommitResult') ||
  /Network|Timeout|ServerSelection/.test(e?.name || ''));
function requireHealthy(state=execution) {
  if(state.now()>=state.deadline && !state.containmentExceeded) {
    state.containmentExceeded=true;
    interrupt('315-second watchdog',state);
  }
  if(state.stop) throw new DomainHold('Admission closed: '+state.stop,{cause:state.evidenceError});
}
function openJournal(path,header,state=execution) {
  requireHealthy(state);
  evidenceCallback(()=>{state.journal=state.io.openSync(path,'wx',0o600);},state);
  record('start',header,state);
  requireHealthy(state);
}
function closeJournal(state=execution) {
  if(state.journal===undefined) return;
  const fd=state.journal;
  state.journal=undefined;
  evidenceCallback(()=>state.io.closeSync(fd),state);
}
function interrupt(reason,state=execution) {
  closeAdmission(reason,state);
  record('interrupted',{outcome:'potentially-unknown',reason},state);
}
function installSignalHandlers(emitter=process,state=execution) {
  const bindings=['SIGTERM','SIGINT'].map(signal=>[signal,()=>evidenceCallback(()=>{
    interrupt(signal,state);
  },state)]);
  for(const [signal,handler] of bindings) emitter.on(signal,handler);
  return ()=>{for(const [signal,handler] of bindings) emitter.off(signal,handler);};
}
function armWatchdog(state,terminate) {
  const remaining=state.deadline-state.now();
  if(remaining<=0) {
    interrupt('315-second watchdog',state);
    requireHealthy(state);
  }
  return setTimeout(()=>{
    interrupt('315-second watchdog',state);
    terminate(124);
  },remaining);
}
function sameTransaction(x,y) {
  return Boolean(x && y && x.label && x.session && x.txn &&
    x.label===y.label && x.session===y.session && x.txn===y.txn);
}
function lastComplete(bytes) {
  const rows=bytes.toString().split('\n');
  a.equal(rows.pop(),'');
  const parsed=rows.map(x=>JSON.parse(x));
  const completion=parsed.pop();
  a.equal(completion?.kind,seal);
  a.equal(completion?.teardown,'complete');
  const operations=new Map(), intents=new Set(), contenders=new Set(), observations=new Map(), commands=new Map();
  const successful=['success','expected-domain-conflict','contenders-settled'];
  for(const row of parsed) {
    a.ok(![seal,'observation-deadline','interrupted','failed'].includes(row.kind));
    if(row.kind==='contender-started') {a.ok(!contenders.has(row.label));contenders.add(row.label);}
    if(row.kind==='contender-settled') {
      a.ok(!row.unknown && !row.deadlineState);
      a.ok(row.status==='fulfilled' ||
        (row.status==='rejected' && row.error?.statusCode===409 && row.error.code==='ACTION_APPROVAL_STATE_CONFLICT'));
      a.ok(contenders.delete(row.label));
    }
    if(row.kind==='intent') {
      a.ok(row.label && !intents.has(row.label));
      intents.add(row.label);
    }
    if(row.kind==='started') {
      a.ok(!operations.has(row.label));
      operations.set(row.label,{});
    }
    const operation=operations.get(row.label);
    if(row.kind==='settled') {
      a.ok(operation && !operation.outcome);
      a.ok(!row.late && !row.unknown);
      a.ok([...successful,'failed-requires-reconciliation'].includes(row.outcome));
      operation.outcome=row.outcome;
    }
    if(row.kind==='tentative') {
      a.equal(row.label,'B-rollback');
      a.ok(operation && !operation.tentative && !operation.outcome);
      a.ok(row.approval && row.event && sameTransaction(row.transaction,{...row.transaction,label:row.label}));
      operation.tentative=row;
    }
    if(row.kind==='independent-observation' && ['B-before-rollback','B-after-rollback'].includes(row.label)) {
      a.ok(!observations.has(row.label));
      observations.set(row.label,row);
    }
    if(row.kind==='command-start') {
      a.ok(row.request && !commands.has(row.request));
      commands.set(row.request,{start:row});
    }
    if(row.kind==='command-end') {
      const command=commands.get(row.request);
      a.ok(command && !command.end && sameTransaction(command.start,row) && command.start.command===row.command);
      command.end=row;
    }
    if(row.kind==='rollback-resolved') {
      a.equal(row.label,'B-rollback');
      a.equal(operation?.outcome,'failed-requires-reconciliation');
      const tentative=operation.tentative;
      a.ok(tentative && !operation.resolved && sameTransaction(row.transaction,tentative.transaction));
      a.deepEqual([row.approval,row.event,row.tentativeEventAbsent],[tentative.approval,tentative.event,true]);
      const abort=commands.get(row.abortRequest)?.end;
      a.ok(sameTransaction(abort,row.transaction) && abort.command==='abortTransaction' && acceptedCommand(abort));
      const before=observations.get('B-before-rollback'), after=observations.get('B-after-rollback');
      a.ok(before && after);
      for(const field of ['row','parameters','audit']) a.deepEqual(after[field],before[field]);
      a.equal(id(EJSON.deserialize(after.row)._id),row.approval);
      a.ok(!after.audit.some(event=>id(EJSON.deserialize(event)._id)===row.event));
      operation.resolved=true;
    }
  }
  for(const operation of operations.values()) {
    a.ok(operation.resolved || (!operation.tentative && successful.includes(operation.outcome)));
  }
  for(const label of intents) a.ok(operations.get(label)?.outcome);
  a.equal(contenders.size,0);
  return completion;
}
function allowOperation(state,label) {
  const now=state.now();
  if(now-state.origin>=ADMISSION || state.deadline-now<RESERVE) closeAdmission('time budget exhausted',state);
  requireHealthy(state);
  if(state.admitted.has(label)) throw new DomainHold('Operation already admitted: '+label);
  state.admitted.add(label);
}
async function observe(label, when, fn, state=execution, success='success') {
  allowOperation(state,label);
  record('intent',{label},state);
  requireHealthy(state);
  const limit=state.now()+when;
  let late=false;
  const breach=()=>{
    if(late) return;
    late=true;
    closeAdmission('observation deadline',state);
    record('observation-deadline',{label,outcome:'unresolved'},state);
  };
  const timer=setTimeout(breach,when);
  try {
    record('started',{label},state);
    requireHealthy(state);
    let result;
    try {result=await fn();}
    catch(e) {
      if(state.now()>=limit) breach();
      const outcome=conflict(e)?'expected-domain-conflict':
        rawUnknown(e)?'unknown-commit':'failed-requires-reconciliation';
      if(rawUnknown(e)) closeAdmission(outcome,state);
      record('settled',{label,outcome,late,error:classification(e)},state);
      if(late) throw new DomainHold('Late failure: '+label,{cause:e});
      throw e;
    }
    if(state.now()>=limit) breach();
    record('settled',{label,outcome:success,late},state);
    if(late) throw new DomainHold('Late success: '+label);
    requireHealthy(state);
    return result;
  } finally {clearTimeout(timer);}
}
function classification(e) {
  return {name:e?.name,code:e?.code,codeName:e?.codeName,statusCode:e?.statusCode,labels:
    ['UnknownTransactionCommitResult','TransientTransactionError'].filter(x=>e?.hasErrorLabel?.(x))};
}
function install(clean, obj, key, create) {
  const d=Object.getOwnPropertyDescriptor(obj,key);
  const original=obj[key];
  const replacement=create(original);
  a.equal(Reflect.set(obj,key,replacement),true);
  clean.push(()=>d?Object.defineProperty(obj,key,d):delete obj[key]);
}
async function managed(fn) {
  const clean=[], errors=[];
  let result;
  try {result=await fn(clean);} catch(e){errors.push(e);}
  for(const close of clean.reverse()) {
    try {await close();} catch(e){errors.push(e);}
  }
  if(errors.length===1) throw errors[0];
  if(errors.length) throw new AggregateError(errors,'Operation and teardown errors');
  return result;
}
function contexts(clean) {
  return actors.map(actor=>{
    const oldId=process.env.CPIS_OWNER_ID, oldKey=process.env.CPIS_OWNER_API_KEY;
    const key=crypto.randomBytes(32).toString('hex');
    try {
      process.env.CPIS_OWNER_ID=actor;
      process.env.CPIS_OWNER_API_KEY=key;
      const ctx=authenticateOwner(key);
      clean.push(()=>invalidateAuthorizationContext(ctx));
      return ctx;
    } finally {
      for(const [k,v] of [['CPIS_OWNER_ID',oldId],['CPIS_OWNER_API_KEY',oldKey]]) {
        if(v===undefined) delete process.env[k]; else process.env[k]=v;
      }
    }
  });
}
function barrier(wait, fail) {
  const first=new Map();
  let resolve,reject,timer;
  const gate=new Promise((ok,no)=>{resolve=ok;reject=no;});
  gate.catch(()=>{});
  let closed=false, released=false;
  function abort(e) {
    if(closed) return;
    closed=true;
    clearTimeout(timer);
    fail(e);
    reject(e);
  }
  return {
    async arrive(label,evidence) {
      if(first.has(label)) {record('callback-retry',{label,...evidence});return;}
      if(!first.size) timer=setTimeout(()=>abort(new Error('First-read barrier deadline')),wait);
      first.set(label,evidence);
      record('first-read',{label,...evidence});
      if(first.size===2 && !closed) {
        const [x,y]=first.values();
        if(x.session===y.session || x.approval!==y.approval ||
           !x.active || !y.active || x.status!=='approved' || y.status!=='approved') {
          abort(new Error('Invalid concurrent read evidence'));
        } else {
          closed=true;released=true;clearTimeout(timer);record('barrier-released');resolve();
        }
      }
      await gate;
    },abort, didRelease:()=>released, close:()=>abort(new Error('Barrier disposed')),
  };
}
function readEnrollment() {
  const path=root+'/evidence/enrollment.json';
  a.equal(hash(path),originalPin);
  return JSON.parse(fs.readFileSync(path));
}
function preflight(t) {
  a.equal(fs.realpathSync(work),work);
  a.equal(git('rev-parse','HEAD'),head);
  a.equal(git('branch','--show-current'),'feature/mb010-action-approval-revocation');
  a.equal(sha(git('for-each-ref','--format=%(refname) %(objectname)',
    'refs/heads','refs/remotes','refs/tags')+'\n'),refHash);
  const expected=Object.keys(t.sourceHashes).filter(x=>x!=='AGENTS.md').sort();
  const porcelain=execFileSync('/usr/bin/git',['status','--porcelain=v1','-z','-uall'],
    {cwd:work,env:{...process.env,GIT_OPTIONAL_LOCKS:'0'}}).toString().split('\0');
  a.equal(porcelain.pop(),'');
  a.deepEqual(porcelain.sort(),expected.map(x=>' M '+x));
  for(const [p,h] of Object.entries(t.sourceHashes)) a.equal(hash(work+'/'+p),h,p);
  a.equal(git('diff','--check'),'');
}
function processPin(t) {
  a.equal(t.endpoint,endpoint);
  a.equal(hash(t.binary),t.binarySha256);
  a.equal(hash(t.config),t.configSha256);
  const {dev,ino}=fs.statSync(fs.realpathSync(t.data));
  a.deepEqual([dev,ino],[t.dev,t.ino]);
  const ps=(field)=>(exec('/bin/ps',['-ww','-p',String(t.pid),'-o',field+'='])).trim();
  a.equal(ps('uid'),String(t.uid));
  a.equal(ps('lstart'),t.start);
  a.equal(ps('command'),t.binary+' --config '+t.config);
  a.ok(Number(ps('rss'))<=1572864);
  a.ok(Number(exec('/usr/bin/du',['-sk',root]).split(/\s+/)[0])<=2097152);
  a.ok(fs.statfsSync(root).bavail*fs.statfsSync(root).bsize>=4*1024**3);
  const listener=exec('/usr/sbin/lsof',['-nP','-iTCP:50694','-sTCP:LISTEN','-Fpcn']).split('\n');
  a.deepEqual(listener.filter(x=>/^[pn]/.test(x)),['p'+t.pid,'n'+endpoint]);
}
function linked(t) {
  if(mode==='admission'||mode==='live') {a.equal(pin,originalPin);return t;}
  const file=root+'/evidence/restart-enrollment.json';
  a.equal(hash(file),pin);
  const next=JSON.parse(fs.readFileSync(file));
  a.equal(next.previous,originalPin);
  a.equal(next.replicaId,t.replicaId);
  a.notEqual(next.start,t.start);
  a.notEqual(next.processId,t.processId);
  return {...t,pid:next.pid,start:next.start,processId:next.processId};
}
async function connect(t,role,clean) {
  const pw=JSON.parse(fs.readFileSync(root+'/private/auth.json'))[role];
  mongo.set('autoCreate',false);mongo.set('autoIndex',false);
  clean.push(()=>mongo.disconnect());
  await mongo.connect('mongodb://'+endpoint,{
    ...driverOptions,dbName:'cpis',authSource:'admin',
    auth:{username:t.users[role],password:pw},replicaSet:t.replicaSet,
    autoCreate:false,autoIndex:false,
  });
  const db=mongo.connection.db;
  const admin=db.admin();
  const before=Date.now();
  const hello=await admin.command({hello:1});
  const after=Date.now();
  a.equal(hello.isWritablePrimary,true);
  a.equal(hello.setName,t.replicaSet);
  a.equal(id(hello.topologyVersion.processId),t.processId);
  a.ok(hello.logicalSessionTimeoutMinutes>0);
  a.ok(+hello.localTime>=before-1000 && +hello.localTime<=after+1000);
  const status=(await admin.command({connectionStatus:1,showPrivileges:true})).authInfo;
  a.deepEqual(status.authenticatedUsers,[{user:t.users[role],db:'admin'}]);
  a.deepEqual(status.authenticatedUserRoles,[{role:t.users[role],db:'cpis'}]);
  a.equal(status.authenticatedUserPrivileges.length,2);
  for(const [i,name] of names.entries()) {
    const grant=status.authenticatedUserPrivileges.find(x=>x.resource.collection===name);
    a.deepEqual(grant?.resource,{db:'cpis',collection:name});
    a.deepEqual([...grant.actions].sort(),[...t.perms[role][i]].sort());
    const actual=await db.collection(name).listIndexes().toArray();
    a.equal(stable(actual),stable(t.indexes[name]));
  }
  return {rows:db.collection(names[0]), audits:db.collection(names[1]), admin};
}
const relevantLabels = [
  'TransientTransactionError', 'UnknownTransactionCommitResult', 'RetryableWriteError',
  'NoWritesPerformed', 'SystemOverloadedError',
];
const relevantCodeNames = new Set([
  'BadValue','ConflictingOperationInProgress','ExceededTimeLimit','HostNotFound','HostUnreachable',
  'Interrupted','InterruptedAtShutdown','InterruptedDueToReplStateChange','LockTimeout','MaxTimeMSExpired',
  'NetworkTimeout','NoSuchTransaction','NotWritablePrimary','PrimarySteppedDown','ShutdownInProgress',
  'SnapshotTooOld','SnapshotUnavailable','StaleConfig','TransactionTooLargeForCache',
  'UnknownReplWriteConcern','UnsatisfiableWriteConcern','WriteConcernFailed','WriteConflict',
]);
const driverErrorClasses = new Set([
  'MongoServerError','MongoWriteConcernError','MongoNetworkError','MongoNetworkTimeoutError',
  'MongoOperationTimeoutError','MongoServerSelectionError','MongoTransactionError',
  'MongoPoolClearedError','PoolClearedError','PoolClearedOnNetworkError',
]);
function sanitizedCommandError(input) {
  const available=input!==null && typeof input==='object';
  const labels=available && Array.isArray(input.errorLabels)?input.errorLabels:null;
  return {
    classification:available && driverErrorClasses.has(input.name)?input.name:null,
    code:available && Number.isSafeInteger(input.code)?input.code:null,
    codeName:available && relevantCodeNames.has(input.codeName)?input.codeName:null,
    labels:labels===null?null:relevantLabels.filter(label=>labels.includes(label)),
  };
}
function commandReply(reply) {
  if(reply==null) return {classification:'unavailable'};
  if(typeof reply!=='object' || Array.isArray(reply)) return {classification:'malformed'};
  if(Object.hasOwn(reply,'writeConcernError')) {
    return {classification:'write-concern-error',error:sanitizedCommandError(reply.writeConcernError),
      labels:sanitizedCommandError(reply).labels};
  }
  if(reply.ok!==1) return {classification:reply.ok===0?'command-error':'malformed'};
  if(Object.hasOwn(reply,'writeErrors') && !Array.isArray(reply.writeErrors)) return {classification:'malformed'};
  if(reply.writeErrors?.length) return {classification:'write-errors',error:sanitizedCommandError(reply.writeErrors[0]),
    labels:sanitizedCommandError(reply).labels};
  return {classification:'clean'};
}
function settlementEvidence(command,success,event) {
  const reply=success?commandReply(event.reply):null;
  const terminal=['commitTransaction','abortTransaction'].includes(command);
  return {
    failure:success?null:sanitizedCommandError(event.failure),
    reply,
    transactionOutcome:terminal?(reply?.classification==='clean'?
      (command==='commitTransaction'?'clean-commit-reply':'clean-abort-reply'):'potentially-unknown'):null,
  };
}
function acceptedCommand(event) {
  return event.success===true && (!['commitTransaction','abortTransaction'].includes(event.command) ||
    event.reply?.classification==='clean');
}
function transactionEvidence() {
  const latest=new Map(), pending=new Map(), finished=new Map();
  return {
    latest,
    start(request,event) {
      a.ok(!pending.has(request) && !finished.has(request));
      pending.set(request,event);
      latest.set(event.label,event);
    },
    settle(request,success,evidence) {
      const event=pending.get(request);
      a.ok(event && !finished.has(request));
      pending.delete(request);
      finished.set(request,{...event,request,success,...evidence});
      return finished.get(request);
    },
    require(tx,names) {
      return names.map(command=>{
        const matched=[...finished.values()].find(e=>acceptedCommand(e) && sameTransaction(e,tx) && e.command===command);
        a.ok(matched,'Missing correlated '+command);
        a.ok(![...pending.values()].some(e=>sameTransaction(e,tx) && e.command===command));
        return matched;
      });
    },
  };
}
function commands(clean,client=mongo.connection.getClient(),state=execution) {
  const ledger=transactionEvidence(), known=new Map();
  let databaseTimestamp=false;
  const onStart=e=>evidenceCallback(()=>{
    const x=e.command;
    const label=scope.getStore()?.label;
    if(!label || !x.lsid || x.txnNumber===undefined || x.autocommit!==false) return;
    const session=sha(stable(normalize(x.lsid))).slice(0,20);
    const request=String(e.connectionId)+':'+e.requestId;
    const event={label,session,txn:id(x.txnNumber),command:e.commandName,request};
    if(e.commandName==='findAndModify' && x.findAndModify===names[0]) {
      event.usesDatabaseTimestamp=x.update?.$currentDate?.revokedAt===true;
    }
    ledger.start(request,event);
    known.set(request,event.command);
    record('command-start',event,state);
  },state);
  const finish=success=>e=>evidenceCallback(()=>{
    const request=String(e.connectionId)+':'+e.requestId;
    if(!known.has(request)) return;
    const event=ledger.settle(request,success,settlementEvidence(known.get(request),success,e));
    record('command-end',event,state);
    if(success && event.label==='A-revoke' && event.usesDatabaseTimestamp) databaseTimestamp=true;
  },state);
  const onSuccess=finish(true),onFail=finish(false);
  for(const [key,fn] of [['commandStarted',onStart],['commandSucceeded',onSuccess],['commandFailed',onFail]]) {
    client.on(key,fn);clean.push(()=>client.off(key,fn));
  }
  return {ledger,databaseTimestamp:()=>databaseTimestamp};
}
const fixtureFilter = k => ({...ns,_id:new ObjectId(k)});
const sortAudit = x => x.sort((a,b)=>id(a._id).localeCompare(id(b._id)));
async function pair(d,k) {
  const row=await d.rows.findOne(fixtureFilter(id(k)));
  a.ok(row);
  return {row,audit:sortAudit(await d.audits.find({...ns,approvalId:row._id}).toArray())};
}
function history(p,terminal,from,actor) {
  const expected=[['requested',null,'pending',p.row.requestedBy,p.row.createdAt]];
  if(from==='approved') expected.push(['approved','pending','approved',p.row.approvedBy,p.row.approvedAt]);
  const timestamp=terminal==='expired'?p.row.updatedAt:p.row[terminal+'At'];
  expected.push([terminal,from,terminal,actor,timestamp]);
  a.equal(p.row.status,terminal);
  a.equal(p.row.requestedBy,actors[0]);
  if(from==='approved') a.equal(p.row.approvedBy,actors[1]);
  if(terminal!=='expired') a.equal(p.row[terminal+'By'],actor);
  a.equal(p.audit.length,expected.length);
  a.equal(new Set(p.audit.map(e=>id(e._id))).size,expected.length);
  a.equal(createActionFingerprint(p.row),p.row.actionFingerprint);
  for(const [name,origin,target,by,at] of expected) {
    const matches=p.audit.filter(e=>e.action==='action_approval_'+name);
    a.equal(matches.length,1);
    const e=matches[0];
    a.deepEqual([id(e.approvalId),e.project,e.module,e.actionFingerprint,e.actorId,e.fromStatus,e.toStatus],
      [id(p.row._id),ns.project,ns.module,p.row.actionFingerprint,by,origin,target]);
    a.ok(at instanceof Date && e.occurredAt instanceof Date && Number.isFinite(+at));
    a.equal(+e.occurredAt,+at);
  }
}
function observation(label,p) {
  record('independent-observation',{label,...encodePair(p)});
}
function raceWinner(results,late,ledger,state=execution) {
  const fulfilled=results.filter(x=>x.status==='fulfilled');
  const rejected=results.filter(x=>x.status==='rejected');
  if(rejected.some(x=>rawUnknown(x.reason))) closeAdmission('race commit unknown',state);
  if(late) closeAdmission('late race contender',state);
  requireHealthy(state);
  a.equal(fulfilled.length,1);
  a.equal(rejected.length,1);
  a.ok(conflict(rejected[0].reason));
  const win=fulfilled[0];
  a.ok(sameTransaction(win.tx,{...win.tx,label:win.label}) && rejected[0].tx);
  ledger.require(win.tx,['commitTransaction']);
  a.notEqual(win.tx.session,rejected[0].tx.session);
  a.equal(win.value.status,win.label==='B-revoke'?'revoked':'consumed');
  return win.value.status;
}
async function clock(d,k,expired) {
  return Boolean(await d.rows.findOne({...fixtureFilter(id(k)),
    $expr:{$and:[{$eq:[{$type:'$expiresAt'},'date']},
      {[expired?'$lte':'$gt']:['$expiresAt','$$NOW']}]}},{projection:{_id:1},maxTimeMS:3000}));
}
async function expiry(d,row) {
  const until=+row.createdAt+75000;
  const now=(await d.admin.command({hello:1})).localTime;
  await sleep(Math.max(0,Math.min(+row.expiresAt-+now-300,60000)));
  while(Date.now()<until) {
    if(await clock(d,row._id,true)) return;
    await sleep(250);
  }
  throw new Error('Expiry observation deadline');
}
async function counts(d,rows,events) {
  a.deepEqual(await Promise.all([d.rows.countDocuments(),d.audits.countDocuments()]),[rows,events]);
}
async function live(d,clean,t,manifest) {
  await counts(d,0,0);
  openJournal(manifest,{task:'MB010-A',authorization:process.env.CPIS_EXEC_AUTH,
    pin,namespace:ns,harness:hash(__filename),source:t.sourceHashes});
  pass('I04');
  const [requester,reviewer]=contexts(clean);
  const monitor=commands(clean);
  const op=(label,fn,ms=15000)=>observe(label,ms,()=>scope.run({label},fn));
  const make = async(k,seconds,approved)=>{
    const row=await op(k+'-request',()=>S.request({...shape,impact:'medium',reason:'MB010-A-R01-'+k,
      expiresInSeconds:seconds},requester));
    record('fixture',{label:k,approval:id(row._id),requester:row.requestedBy,type:row.requestedByType,
      project:row.project,module:row.module,fingerprint:row.actionFingerprint,
      plannedHistory:k==='D'?['requested','expired']:['requested','approved',k==='A'?'revoked':k==='B'?'revoked|consumed':'expired']});
    observation(k+'-requested',await pair(d,row._id));
    if(approved) {
      await op(k+'-approve',()=>S.approve(row._id,reviewer));
      observation(k+'-approved',await pair(d,row._id));
    }
    return row;
  };
  const A=await make('A',60,true), C=await make('C',60,true), D=await make('D',60,false);
  a.equal((await pair(d,A._id)).row.status,'approved');
  a.equal(await clock(d,A._id,false),true);pass('F01');
  const revoked=await op('A-revoke',()=>S.revoke(A._id,reviewer));
  const state=await pair(d,A._id);
  observation('A-revoked',state);
  a.deepEqual([revoked.status,state.row.status,state.row.revokedBy],['revoked','revoked',actors[1]]);pass('F02');
  a.equal(monitor.databaseTimestamp(),true);
  a.equal(+state.row.revokedAt,+revoked.revokedAt);
  a.equal(+state.row.revokedAt,+state.row.updatedAt);pass('F03');
  history(state,'revoked','approved',actors[1]);pass('F04');
  await a.rejects(()=>op('A-repeat',()=>S.revoke(A._id,reviewer)),conflict);
  a.deepEqual(await pair(d,A._id),state);pass('F05');
  await a.rejects(()=>op('A-consume',()=>S.consume(A._id,shape,requester)),conflict);
  a.deepEqual(await pair(d,A._id),state);pass('F06');
  const B=await make('B',900,true);
  const before=await pair(d,B._id), sentinel=new Error('Controlled audit rollback');
  let tentative, rollbackTx;
  observation('B-before-rollback',before);
  await managed(async restore=>{
    install(restore,E,'create',original=>async function(event,session){
      if(id(event.approvalId)!==id(B._id)||event.action!=='action_approval_revoked') {
        return Reflect.apply(original,this,[event,session]);
      }
      a.ok(session.inTransaction());
      const row=await d.rows.findOne(fixtureFilter(id(B._id)),{session});
      a.deepEqual([row.status,row.revokedBy,+row.revokedAt],['revoked',actors[1],+event.occurredAt]);
      const written=await Reflect.apply(original,this,[event,session]);
      a.ok(await d.audits.findOne({...ns,_id:written._id,approvalId:B._id},{session}));
      tentative=written._id;
      rollbackTx=monitor.ledger.latest.get('B-rollback');
      a.ok(rollbackTx);
      a.equal(rollbackTx.session,sha(stable(normalize(session.id))).slice(0,20));
      record('tentative',{label:'B-rollback',approval:id(B._id),event:id(tentative),transaction:rollbackTx,
        independentlyObservedInTransaction:true});
      throw sentinel;
    });
    await a.rejects(()=>op('B-rollback',()=>S.revoke(B._id,reviewer)),e=>e===sentinel);
  });
  a.ok(tentative);pass('F07');
  const [,,,abort]=monitor.ledger.require(rollbackTx,['findAndModify','insert','find','abortTransaction']);
  pass('F08');
  const afterRollback=await pair(d,B._id);
  a.deepEqual(afterRollback,before);
  observation('B-after-rollback',afterRollback);
  a.equal(await d.audits.findOne({_id:tentative}),null);
  record('rollback-resolved',{label:'B-rollback',transaction:rollbackTx,abortRequest:abort.request,
    approval:id(B._id),event:id(tentative),tentativeEventAbsent:true});pass('F09');
  a.equal(await clock(d,B._id,false),true);
  let race, overlapped=false;
  await managed(async restore=>{
    const gate=barrier(5000,()=>closeAdmission('barrier failed'));
    restore.push(gate.close);
    install(restore,R,'findById',original=>async function(k,grants,session){
      const label=scope.getStore()?.label;
      if(id(k)!==id(B._id) || !['B-revoke','B-consume'].includes(label)) {
        return Reflect.apply(original,this,[k,grants,session]);
      }
      try {
        const row=await Reflect.apply(original,this,[k,grants,session]);
        const sessionKey=sha(stable(normalize(session.id))).slice(0,20);
        const evidence=monitor.ledger.latest.get(label);
        a.ok(evidence?.txn && evidence.session===sessionKey);
        await gate.arrive(label,{session:sessionKey,txn:evidence.txn,
          active:session.inTransaction(),approval:id(k),status:row?.status});
        return row;
      } catch(e){gate.abort(e);throw e;}
    });
    const contender=async(label,run)=>{
      record('contender-started',{label});
      let result;
      try {requireHealthy();result={status:'fulfilled',value:await scope.run({label},run)};}
      catch(reason){result={status:'rejected',reason};}
      const tx=monitor.ledger.latest.get(label);
      const unknown=rawUnknown(result.reason);
      if(unknown) closeAdmission('race commit unknown');
      record('contender-settled',{label,status:result.status,tx,unknown,
        terminal:result.value?.status,error:classification(result.reason),deadlineState:execution.stop});
      return {...result,tx,label};
    };
    race=await observe('B-race',20000,()=>Promise.all([
      contender('B-revoke',()=>S.revoke(B._id,reviewer)),
      contender('B-consume',()=>S.consume(B._id,shape,requester)),
    ]),execution,'contenders-settled');
    overlapped=gate.didRelease();
  });
  a.ok(overlapped);requireHealthy();pass('F10');
  const winner=raceWinner(race,false,monitor.ledger);pass('F11');
  const b=await pair(d,B._id);
  observation('B-terminal',b);
  history(b,winner,'approved',winner==='revoked'?actors[1]:actors[0]);
  a.deepEqual(b.audit.filter(x=>x.toStatus!==winner),before.audit);pass('F12');
  for(const [row,k,from,n] of [[C,'C','approved',13],[D,'D','pending',15]]) {
    await expiry(d,row);
    await a.rejects(()=>op(k+'-expire',()=>S.revoke(row._id,reviewer)),conflict);
    const p=await pair(d,row._id);observation(k+'-expired',p);a.equal(p.row.status,'expired');pass('F'+n);
    history(p,'expired',from,actors[1]);pass('F'+(n+1));
  }
  await expiry(d,A);
  await a.rejects(()=>op('A-after-expiry',()=>S.revoke(A._id,reviewer)),conflict);
  a.deepEqual(await pair(d,A._id),state);pass('F17');
  await counts(d,4,11);
  const fixtures=await Promise.all([A,B,C,D].map(x=>pair(d,x._id)));
  requireHealthy();pass('F18 assertions');
  return {pin,namespace:ns,fixtures:fixtures.map(encodePair)};
}
function verifiedManifest(bytes,expected) {
  a.equal(sha(bytes),expected);
  return lastComplete(bytes);
}
function manifestAt(file) {
  const bytes=fs.readFileSync(file);
  const entry=verifiedManifest(bytes,manifestHash);
  const records=bytes.toString().trimEnd().split('\n').map(x=>JSON.parse(x));
  const header=records[0];
  a.deepEqual([header.kind,header.pin,header.namespace],['start',originalPin,ns]);
  a.equal(records.filter(x=>x.kind==='fixture').length,4);
  a.equal(records.filter(x=>x.kind===seal).length,1);
  a.equal(records.some(x=>['observation-deadline','interrupted','failed'].includes(x.kind)),false);
  a.equal(entry.pin,originalPin);a.deepEqual(entry.namespace,ns);
  const list=entry.fixtures.map(decodePair);
  a.equal(list.length,4);
  a.deepEqual(list.map(x=>x.audit.length),[3,3,3,2]);
  a.equal(new Set(list.map(x=>id(x.row._id))).size,4);
  const recorded=records.filter(x=>x.kind==='fixture').map(x=>x.approval).sort();
  a.deepEqual(list.map(x=>id(x.row._id)).sort(),recorded);
  a.equal(new Set(list.flatMap(x=>x.audit.map(e=>id(e._id)))).size,11);
  for(const {row,audit} of list) {
    a.deepEqual([row.project,row.module,row.requestedBy,row.requestedByType,row.action],
      [ns.project,ns.module,actors[0],'human',shape.action]);
    a.equal(createActionFingerprint(row),row.actionFingerprint);
    for(const e of audit) a.deepEqual([id(e.approvalId),e.project,e.module,e.actionFingerprint],
      [id(row._id),ns.project,ns.module,row.actionFingerprint]);
  }
  return list;
}
async function cleanup(d,manifest) {
  const expected=manifestAt(manifest);
  openJournal(root+'/evidence/mb010-a-db-r01-cleanup.jsonl',{
    task:'MB010-A',authorization:process.env.CPIS_EXEC_AUTH,pin,manifestHash});
  const session=await mongo.startSession();
  let deleted;
  await managed(async clean=>{
    clean.push(()=>session.endSession());
    await observe('cleanup',30000,()=>session.withTransaction(async()=>{
      requireHealthy();
      const approvals=await d.rows.find({}, {session}).toArray();
      const events=await d.audits.find({}, {session}).toArray();
      a.deepEqual([approvals.length,events.length],[4,11]);
      const rows=[],audit=[];
      for(const {row,audit:history} of expected) {
        a.deepEqual(normalize(approvals.find(x=>id(x._id)===id(row._id))),normalize(row));
        rows.push(approvalPredicate(row));
        for(const e of history) {
          a.deepEqual(normalize(events.find(x=>id(x._id)===id(e._id))),normalize(e));
          audit.push(eventPredicate(e));
        }
      }
      deleted=await exactDeletes(d,audit,rows,session);
    }));
  });
  a.deepEqual(deleted,[11,4]);
  requireHealthy();
  for(const k of ['C01','C02','C03']) pass(k+' assertions');
  return {pin,manifestHash,deleted};
}
async function exactDeletes(d,audit,rows,session,state=execution) {
  requireHealthy(state);
  const er=await d.audits.deleteMany({$or:audit},{session});
  a.equal(er.deletedCount,11);
  requireHealthy(state);
  const ar=await d.rows.deleteMany({$or:rows},{session});
  a.equal(ar.deletedCount,4);
  requireHealthy(state);
  return [er.deletedCount,ar.deletedCount];
}
function finalize(completion,state=execution) {
  requireHealthy(state);
  if(completion) record(seal,{...completion,teardown:'complete'},state);
  closeJournal(state);
  requireHealthy(state);
}
async function binding() {
  const sentinel=new Error('offline binding sentinel');
  let seen=0, ended=0;
  const approval={...shape,_id:new ObjectId(),status:'approved',impact:'medium',
    requestedBy:actors[0],requestedByType:'human',expiresAt:new Date(Date.now()+60000)};
  approval.actionFingerprint=createActionFingerprint(approval);
  const session={inTransaction:()=>true,withTransaction:fn=>fn(),endSession:async()=>{ended++;}};
  const originals=[mongo.startSession,R.findById,R.transition,E.create];
  await a.rejects(()=>managed(async clean=>{
    const [,ctx]=contexts(clean);
    install(clean,mongo,'startSession',()=>async()=>session);
    install(clean,R,'findById',()=>async function(k,_grants,s){
      a.equal(this,R);a.equal(id(k),id(approval._id));a.equal(s,session);seen++;return approval;
    });
    install(clean,R,'transition',()=>async function(input,s){
      a.equal(this,R);a.equal(s,session);a.equal(input.toStatus,'revoked');
      return {...approval,status:'revoked',revokedAt:new Date()};
    });
    install(clean,E,'create',()=>async function(event,s){
      a.equal(this,E);a.equal(s,session);a.equal(event.actorId,actors[1]);
      a.equal(event.action,'action_approval_revoked');seen++;throw sentinel;
    });
    await S.revoke(approval._id,ctx);
  }),e=>e===sentinel);
  a.deepEqual([mongo.startSession,R.findById,R.transition,E.create],originals);
  a.deepEqual([seen,ended],[2,1]);pass('B01');
  let ctx, released=0;
  const hookObj={hook(){return 1;}};
  const original=hookObj.hook;
  await a.rejects(()=>managed(async clean=>{
    [ctx]=contexts(clean);
    clean.push(()=>{released++;});
    install(clean,hookObj,'hook',()=>()=>2);
    a.equal(hookObj.hook(),2);
    throw sentinel;
  }),e=>e===sentinel);
  a.equal(hookObj.hook,original);a.equal(released,1);
  await a.rejects(()=>S.revoke(approval._id,ctx),e=>e.statusCode===401);
  pass('B02');
}
async function diagnostics() {
  await binding();
  const verify={active:true,approval:'B',status:'approved',txn:'1'};
  let first=false;
  const b=barrier(100,()=>a.fail('Unexpected barrier failure'));
  const p=b.arrive('revoke',{...verify,session:'one'}).then(()=>{first=true;});
  await Promise.resolve();a.equal(first,false);
  await b.arrive('consume',{...verify,session:'two'});await p;a.equal(b.didRelease(),true);
  await b.arrive('revoke',{...verify,session:'one',txn:'2'});
  b.close();
  let failures=0;
  let test=barrier(5,()=>{failures++;});
  await a.rejects(()=>test.arrive('r',{...verify,session:'one'}),/deadline/);
  test.close();
  test=barrier(100,()=>{failures++;});
  const waiting=test.arrive('r',{...verify,session:'one'});
  test.abort(new Error('participant failed'));
  await a.rejects(()=>waiting,/participant failed/);test.close();a.equal(failures,2);
  pass('barrier, deadline, retry bypass, participant failure and cleanup');
  await correctionDiagnostics();
}

async function guardedOffline() {
  let attempts=0;
  await managed(async clean=>{
    const deny=()=>function(){attempts++;throw new Error('Offline connection forbidden');};
    install(clean,mongo,'connect',deny);
    install(clean,mongo,'createConnection',deny);
    install(clean,mongo.Connection.prototype,'openUri',deny);
    install(clean,mongo.mongo.MongoClient.prototype,'connect',deny);
    install(clean,mongo.mongo.MongoClient,'connect',deny);
    await diagnostics();
    a.equal(attempts,0);
    a.equal(mongo.connection.readyState,0);
  });
  pass('HC10 offline isolation: 0 connection attempts');
}
async function correctionDiagnostics() {
  const run=async(id,tests)=>{
    const start=performance.now(), before=assertionCalls;
    for(const [label,test] of Object.entries(tests)) {
      try {await test();} catch(e){throw new Error(id+' '+label,{cause:e});}
    }
    console.log(id+' '+Object.keys(tests).length+' cases, '+(assertionCalls-before)+' assertion calls PASS '
      +(performance.now()-start).toFixed(1)+' ms');
  };
  const fixture=(parameters=shape.parameters)=>{
    const at=new Date(1760000000000);
    const row={...shape,parameters,_id:new ObjectId(),impact:'medium',expiresAt:new Date(+at+60000),
      createdAt:at,approvedAt:new Date(+at+1000),revokedAt:new Date(+at+2000),
      approvedBy:actors[1],revokedBy:actors[1],requestedBy:actors[0],requestedByType:'human',status:'revoked'};
    row.actionFingerprint=createActionFingerprint(row);
    const audit=[['requested',null,'pending',actors[0],at],
      ['approved','pending','approved',actors[1],row.approvedAt],
      ['revoked','approved','revoked',actors[1],row.revokedAt]].map(([k,fromStatus,toStatus,actorId,occurredAt])=>({
        ...ns,_id:new ObjectId(),approvalId:row._id,action:'action_approval_'+k,
        fromStatus,toStatus,actorId,occurredAt,actionFingerprint:row.actionFingerprint,
      }));
    return {row,audit};
  };
  const roundtrip=p=>decodePair(JSON.parse(JSON.stringify(encodePair(p))));
  await run('HC01',{
    'numeric fixture and fingerprint':()=>{const p=fixture();a.deepEqual(roundtrip(p),p);},
    'nested JSON':()=>{const p=fixture({revision:1,nested:{array:[false,null,[0.5,true]]}});a.deepEqual(roundtrip(p),p);},
    'BSON identity and dates':()=>{const p=roundtrip(fixture());a.ok(p.row._id instanceof ObjectId);a.ok(p.audit[0].occurredAt instanceof Date);},
    'malformed representation':()=>{const p=encodePair(fixture());p.parameters={revision:{$numberInt:'1'}};a.throws(()=>decodePair(p));},
    'sealed round trip':()=>{const p=fixture();const b=Buffer.from(JSON.stringify({kind:'complete',teardown:'complete',fixtures:[encodePair(p)]})+'\n');a.deepEqual(decodePair(verifiedManifest(b,sha(b)).fixtures[0]),p);},
    'manifest digest mismatch':()=>a.throws(()=>verifiedManifest(Buffer.from('{}'),'0'.repeat(64))),
    'exact predicate fields':()=>{const {row,audit}=roundtrip(fixture());a.deepEqual(approvalPredicate(row),{
      _id:row._id,...ns,requestedBy:actors[0],requestedByType:'human',status:'revoked',actionFingerprint:row.actionFingerprint});
      const e=audit[2];a.deepEqual(eventPredicate(e),{_id:e._id,...ns,approvalId:row._id,actorId:actors[1],
        action:'action_approval_revoked',fromStatus:'approved',toStatus:'revoked',actionFingerprint:row.actionFingerprint,occurredAt:row.revokedAt});},
  });
  const storage=(key,partial=false)=>{
    const f={openSync:()=>123,writeSync:(_fd,buf)=>Buffer.byteLength(buf),fsyncSync:()=>{},closeSync:()=>{}};
    const failure=new Error(key);
    f[key]=partial?()=>0:()=>{throw failure;};
    return {state:newExecution(undefined,f),failure};
  };
  const storedFailure=(key,partial=false)=>{
    const {state,failure}=storage(key,partial);
    try {openJournal('synthetic',{},state);closeJournal(state);} catch(e){a.ok(e instanceof DomainHold);}
    a.equal(state.stop,'evidence failure');
    if(!partial) a.equal(state.evidenceError,failure);
    else a.match(state.evidenceError.message,/Partial/);
    a.throws(()=>requireHealthy(state));
    return state;
  };
  await run('HC02',{
    open:()=>storedFailure('openSync'),
    write:()=>storedFailure('writeSync'),
    partial:()=>storedFailure('writeSync',true),
    fsync:()=>storedFailure('fsyncSync'),
    close:()=>storedFailure('closeSync'),
    'failure handler does not recur':()=>{const x=storedFailure('writeSync');const original=x.evidenceError;record('failed',{},x);a.equal(x.evidenceError,original);},
    'observation callback':async()=>{
      const {state}=storage('fsyncSync');const fail=state.io.fsyncSync;
      state.io.fsyncSync=()=>{};
      state.journal=123;
      await a.rejects(()=>observe('synthetic',5,async()=>{
        state.io.fsyncSync=fail;
        await sleep(20);
        return 'settled';
      },state),/Late success/);
      a.ok(state.evidenceError);
    },
    'command callback':async()=>{
      const {state}=storage('writeSync');state.journal=123;
      const client=new (require('node:events').EventEmitter)();
      await managed(async clean=>{
        commands(clean,client,state);
        a.doesNotThrow(()=>scope.run({label:'synthetic'},()=>client.emit('commandStarted',{
          connectionId:1,requestId:1,commandName:'find',
          command:{lsid:{id:'synthetic'},txnNumber:1,autocommit:false},
        })));
        a.ok(state.evidenceError);
      });
      a.equal(client.listenerCount('commandStarted'),0);
    },
    'watchdog callback':async()=>{
      const {state}=storage('writeSync');state.journal=123;
      state.deadline=state.now()+10;
      let code;armWatchdog(state,c=>{code=c;});await sleep(25);
      a.equal(code,124);a.ok(state.evidenceError);a.equal(state.stop,'315-second watchdog');
    },
  });
  await run('HC03',{
    'absolute deadline includes preflight':()=>{
      let t=100;const state=newExecution(()=>t);t+=12000;a.equal(state.deadline-state.now(),303000);
    },
    'admission ceiling':()=>{
      let t=0;const state=newExecution(()=>t);t=180000;a.throws(()=>allowOperation(state,'write'));
    },
    'insufficient reserve':()=>{
      let t=0;const state=newExecution(()=>t);state.deadline=134999;a.throws(()=>allowOperation(state,'write'));
    },
    'late success and original promise':async()=>{
      const state=newExecution();let resolve,calls=0;
      const pending=observe('success',5,()=>{calls++;return new Promise(ok=>{resolve=ok;});},state);
      await sleep(20);a.equal(state.stop,'observation deadline');
      await a.rejects(()=>observe('second',10,()=>{calls++;},state),/Admission closed/);
      resolve(1);await a.rejects(()=>pending,/Late success/);a.equal(calls,1);
    },
    'late failure retains original cause':async()=>{
      const state=newExecution();let reject;
      const pending=observe('failure',5,()=>new Promise((_,no)=>{reject=no;}),state);
      await sleep(20);const err=new Error('original');reject(err);
      await a.rejects(()=>pending,e=>e.cause===err);
    },
    'unknown holds without retry':async()=>{
      const state=newExecution();let calls=0;
      const err=new Error('unknown');err.hasErrorLabel=x=>x==='UnknownTransactionCommitResult';
      await a.rejects(()=>observe('unknown',100,()=>{calls++;throw err;},state),e=>e===err);
      await a.rejects(()=>observe('unknown',100,()=>{calls++;},state),/Admission closed/);a.equal(calls,1);
    },
  });
  await run('HC04',{
    'before admission':async()=>{const state=newExecution();interrupt('signal',state);
      await a.rejects(()=>observe('write',50,()=>a.fail('admitted'),state));},
    'during admitted operation':async()=>{const state=newExecution();
      await a.rejects(()=>observe('write',50,async()=>{interrupt('signal',state);return 'settled';},state));},
    'after settlement':async()=>{const state=newExecution();await observe('write',50,()=>1,state);
      interrupt('signal',state);a.throws(()=>finalize({ok:true},state));},
    'between cleanup deletes':async()=>{const state=newExecution();
      const d={audits:{deleteMany:async()=>{interrupt('signal',state);return {deletedCount:11};}},
        rows:{deleteMany:()=>a.fail('second delete admitted')}};
      await a.rejects(()=>exactDeletes(d,[],[],{},state));},
    'cleanup retry entry':async()=>{const state=newExecution();interrupt('signal',state);
      await a.rejects(()=>exactDeletes({},[],[],{},state),/Admission closed/);},
    'final operation and teardown':async()=>{const state=newExecution();
      const result=await managed(async clean=>{clean.push(()=>interrupt('signal',state));return {done:true};});
      a.throws(()=>finalize(result,state),/Admission closed/);},
  });
  const tx={label:'B-rollback',session:'s1',txn:'10'};
  const transaction=(abort=tx)=>{
    const ledger=transactionEvidence();
    for(const [i,command] of ['find','findAndModify','insert','abortTransaction'].entries()){
      ledger.start(String(i),{...(command==='abortTransaction'?abort:tx),command});
      ledger.settle(String(i),true,settlementEvidence(command,true,{reply:{ok:1}}));
    }
    return ledger;
  };
  await run('HC05',{
    correct:()=>transaction().require(tx,['find','findAndModify','insert','abortTransaction']),
    'wrong session':()=>a.throws(()=>transaction({...tx,session:'s2'}).require(tx,['abortTransaction'])),
    'wrong transaction and retry separation':()=>a.throws(()=>transaction({...tx,txn:'11'}).require(tx,['abortTransaction'])),
    'unrelated abort':()=>a.throws(()=>transaction({...tx,label:'B-race'}).require(tx,['abortTransaction'])),
    'duplicate or missing settlement':()=>{
      const ledger=transaction();a.throws(()=>ledger.settle('3',true));a.throws(()=>ledger.settle('missing',true));
      ledger.start('pending',{...tx,command:'abortTransaction'});a.throws(()=>ledger.require(tx,['abortTransaction']));
    },
  });
  const bytes=(...lines)=>Buffer.from(lines.map(x=>JSON.stringify(x)+'\n').join(''));
  const complete={kind:'complete',teardown:'complete'};
  await run('HC06',{
    'valid settled journal':()=>a.deepEqual(lastComplete(bytes({kind:'started',label:'A'},{kind:'settled',label:'A',outcome:'success'},complete)),complete),
    'interrupted journal':()=>a.throws(()=>lastComplete(bytes({kind:'interrupted'},complete))),
    'missing settlement':()=>a.throws(()=>lastComplete(bytes({kind:'started',label:'A'},complete))),
    'tentative is not completion':()=>a.throws(()=>lastComplete(bytes({kind:'tentative',event:'x'}))),
    'corrupt tail':()=>a.throws(()=>lastComplete(Buffer.concat([bytes(complete),Buffer.from('{')]))),
    'unknown outcome':()=>a.throws(()=>lastComplete(bytes({kind:'started',label:'A'},{kind:'settled',label:'A',outcome:'unknown-commit'},complete))),
  });
  const assertHistory=p=>history(p,'revoked','approved',actors[1]);
  await run('HC07',{
    'all tuples':()=>assertHistory(fixture()),
    'earlier actor':()=>{const p=fixture();p.audit[0].actorId=actors[1];a.throws(()=>assertHistory(p));},
    'earlier status pair':()=>{const p=fixture();p.audit[1].fromStatus=null;a.throws(()=>assertHistory(p));},
    'duplicate IDs':()=>{const p=fixture();p.audit[1]._id=p.audit[0]._id;a.throws(()=>assertHistory(p));},
    'ownership':()=>{const p=fixture();p.audit[0].module='foreign';a.throws(()=>assertHistory(p));},
    'terminal timestamp':()=>{const p=fixture();p.audit[2].occurredAt=new Date(0);a.throws(()=>assertHistory(p));},
  });
  await run('HC08',{
    'teardown failure blocks acceptance':async()=>{
      const e=new Error('disconnect');await a.rejects(()=>managed(async clean=>{clean.push(()=>{throw e;});return {ok:true};}),x=>x===e);},
    'hook restore and disconnect both attempted':async()=>{
      const a1=new Error('restore'),a2=new Error('disconnect');
      await a.rejects(()=>managed(async clean=>{clean.push(()=>{throw a2;},()=>{throw a1;});}),
        e=>e instanceof AggregateError && e.errors[0]===a1 && e.errors[1]===a2);},
    'close failure after completion record':()=>{
      const {state}=storage('closeSync');openJournal('synthetic',{},state);
      a.throws(()=>finalize({ok:true},state));a.equal(state.stop,'evidence failure');},
    'interrupt before seal':()=>{const state=newExecution();interrupt('signal',state);a.throws(()=>finalize({ok:true},state));},
    'invalid completion':()=>a.throws(()=>lastComplete(bytes({kind:'complete'}))),
  });
  const win=(label,status)=>({label,status:'fulfilled',value:{status},tx:{label,session:label,txn:'1'}});
  const lose=(label,reason=new AppError('conflict',409,'ACTION_APPROVAL_STATE_CONFLICT'))=>
    ({label,status:'rejected',reason,tx:{label,session:label,txn:'1'}});
  const rv=win('B-revoke','revoked'), cv=win('B-consume','consumed');
  const rl=lose('B-revoke'), cl=lose('B-consume');
  const committed=tx=>{
    const ledger=transactionEvidence();
    ledger.start('commit',{...tx,command:'commitTransaction'});
    ledger.settle('commit',true,settlementEvidence('commitTransaction',true,{reply:{ok:1}}));
    return ledger;
  };
  const winner=(x,late=false,state=newExecution())=>
    raceWinner(x,late,committed(x.find(y=>y.status==='fulfilled')?.tx),state);
  await run('HC09',{
    'revoke wins':()=>a.equal(winner([rv,cl]),'revoked'),
    'consume wins':()=>a.equal(winner([rl,cv]),'consumed'),
    'both succeed':()=>a.throws(()=>winner([rv,cv])),
    'both fail':()=>a.throws(()=>winner([rl,cl])),
    'wrong conflict code':()=>a.throws(()=>winner([rv,lose('B-consume',new AppError('conflict',409,'OTHER'))])),
    'unknown commit':()=>{const e=new Error('unknown');e.hasErrorLabel=k=>k==='UnknownTransactionCommitResult';
      const state=newExecution();a.throws(()=>winner([rv,lose('B-consume',e)],false,state));a.equal(state.stop,'race commit unknown');},
    'late settlement':()=>a.throws(()=>winner([rv,cl],true)),
    'group interruption':()=>{const state=newExecution();interrupt('signal',state);a.throws(()=>winner([rv,cl],false,state));},
    'missing correlation':()=>a.throws(()=>winner([rv,{...cl,tx:undefined}])),
  });
  await run('FIND-010-015',{
    'repeated identical and mixed signals':()=>{
      const emitter=new (require('node:events').EventEmitter)();
      const state=newExecution();
      const remove=installSignalHandlers(emitter,state);
      for(const signal of ['SIGINT','SIGINT','SIGTERM','SIGTERM','SIGINT']) {
        a.equal(emitter.emit(signal),true);
        a.throws(()=>requireHealthy(state));
        a.equal(state.stop,'SIGINT');
      }
      remove();
      a.equal(emitter.listenerCount('SIGINT'),0);
      a.equal(emitter.listenerCount('SIGTERM'),0);
    },
  });
  await run('FIND-010-016',{
    'revoke and consume commits':()=>{a.equal(winner([rv,cl]),'revoked');a.equal(winner([rl,cv]),'consumed');},
    'driver commit retry on winning transaction':()=>{
      const latest={...rv,tx:{...rv.tx,txn:'2'}};
      const ledger=transactionEvidence();
      ledger.start('initial',{...rv.tx,command:'commitTransaction'});ledger.settle('initial',false);
      ledger.start('retry1',{...latest.tx,command:'commitTransaction'});ledger.settle('retry1',false);
      ledger.start('retry2',{...latest.tx,command:'commitTransaction'});ledger.settle('retry2',true,settlementEvidence('commitTransaction',true,{reply:{ok:1}}));
      a.equal(raceWinner([latest,cl],false,ledger,newExecution()),'revoked');
    },
    'missing commit':()=>a.throws(()=>raceWinner([rv,cl],false,transactionEvidence(),newExecution()),/Missing correlated/),
    'wrong session':()=>a.throws(()=>raceWinner([rv,cl],false,committed({...rv.tx,session:'other'}),newExecution()),/Missing correlated/),
    'wrong transaction':()=>a.throws(()=>raceWinner([rv,cl],false,committed({...rv.tx,txn:'2'}),newExecution()),/Missing correlated/),
    'unrelated commit':()=>a.throws(()=>raceWinner([rv,cl],false,committed(cl.tx),newExecution()),/Missing correlated/),
    'failed commit':()=>{
      const ledger=transactionEvidence();ledger.start('failed',{...rv.tx,command:'commitTransaction'});
      ledger.settle('failed',false);
      a.throws(()=>raceWinner([rv,cl],false,ledger,newExecution()),/Missing correlated/);
    },
  });
  const trial=encodePair(fixture());
  const approval=id(EJSON.deserialize(trial.row)._id);
  const draft={kind:'tentative',label:tx.label,approval,event:id(new ObjectId()),transaction:tx};
  const abort={...tx,request:'B-abort',command:'abortTransaction'};
  const resolution={kind:'rollback-resolved',label:tx.label,approval,event:draft.event,
    transaction:tx,abortRequest:abort.request,tentativeEventAbsent:true};
  const trialRows=[
    {kind:'independent-observation',label:'B-before-rollback',...trial},
    {kind:'started',label:tx.label},draft,
    {kind:'settled',label:tx.label,outcome:'failed-requires-reconciliation'},
    {...abort,kind:'command-start'},{...abort,kind:'command-end',success:true,...settlementEvidence('abortTransaction',true,{reply:{ok:1}})},
    {kind:'independent-observation',label:'B-after-rollback',...trial},
  ];
  await run('FIND-010-017',{
    'resolved rollback and expected conflict':()=>a.deepEqual(lastComplete(bytes(...trialRows,resolution,
      {kind:'started',label:'conflict'},{kind:'settled',label:'conflict',outcome:'expected-domain-conflict'},complete)),complete),
    'intent without start or settlement':()=>a.throws(()=>lastComplete(bytes({kind:'intent',label:'A'},complete))),
    'unexpected contender rejection':()=>a.throws(()=>lastComplete(bytes(
      {kind:'contender-started',label:'B-revoke'},{kind:'contender-settled',label:'B-revoke',status:'rejected',
        error:{statusCode:409,code:'OTHER'}},complete))),
    'unresolved tentative':()=>a.throws(()=>lastComplete(bytes(...trialRows,complete))),
    'unrelated success cannot resolve failure':()=>a.throws(()=>lastComplete(bytes(...trialRows,
      {kind:'started',label:'other'},{kind:'settled',label:'other',outcome:'success'},complete))),
    'wrong abort transaction':()=>a.throws(()=>lastComplete(bytes(...trialRows.map(row=>
      row.request===abort.request?{...row,txn:'99'}:row),resolution,complete))),
    'unrelated and duplicate resolution':()=>{
      a.throws(()=>lastComplete(bytes(...trialRows,{...resolution,label:'unrelated'},complete)));
      a.throws(()=>lastComplete(bytes(...trialRows,resolution,resolution,complete)));
    },
    'contradictory or missing persistence evidence':()=>{
      a.throws(()=>lastComplete(bytes(...trialRows,{...resolution,tentativeEventAbsent:false},complete)));
      a.throws(()=>lastComplete(bytes(...trialRows.slice(0,-1),resolution,complete)));
    },
  });
  await run('FIND-010-018',{
    'delayed timer cannot bypass pre-seal deadline':()=>{
      let now=0;const state=newExecution(()=>now);now=state.deadline;
      a.throws(()=>finalize({ok:true},state),/315-second watchdog/);
      a.equal(state.containmentExceeded,true);
    },
    'deadline during journal close blocks acceptance':()=>{
      let now=0;const state=newExecution(()=>now,{closeSync:()=>{now=state.deadline;}});
      state.journal=123;
      a.throws(()=>finalize(undefined,state),/315-second watchdog/);
      a.equal(state.journal,undefined);
    },
    'final acceptance deadline after successful finalization':()=>{
      let now=0;const state=newExecution(()=>now);finalize(undefined,state);
      now=state.deadline; a.throws(()=>requireHealthy(state),/315-second watchdog/);
      now=0; a.throws(()=>requireHealthy(state),/315-second watchdog/);
    },
  });
  await run('FIND-010-019/020',{
    'monitoring handlers, failure and clean retry':async()=>{
      const emitter=new (require('node:events').EventEmitter)();
      const lines=[];
      const state=newExecution(undefined,{writeSync:(_fd,data)=>{lines.push(JSON.parse(String(data)));return data.length;},fsyncSync(){}});
      state.journal=123;
      await managed(async clean=>{
        const monitor=commands(clean,emitter,state);
        const start=(requestId,commandName,txnNumber=1)=>scope.run({label:'B-revoke'},()=>emitter.emit('commandStarted',{
          connectionId:1,requestId,commandName,command:{lsid:{id:'synthetic-session'},txnNumber,autocommit:false},
        }));
        const end=(kind,requestId,data)=>emitter.emit(kind,{connectionId:1,requestId,...data});
        start(1,'commitTransaction');
        end('commandFailed',1,{failure:{name:'MongoServerError',code:91,codeName:'ShutdownInProgress',
          errorLabels:['RetryableWriteError','UnknownTransactionCommitResult','private-label'],
          message:'private-message',stack:'private-stack',errmsg:'private-reply',uri:'private-uri'}});
        start(2,'commitTransaction');
        end('commandSucceeded',2,{reply:{ok:1,hidden:'private-reply'}});
        const records=lines.filter(row=>row.kind==='command-end');
        a.deepEqual(records[0].failure,{classification:'MongoServerError',code:91,codeName:'ShutdownInProgress',
          labels:['UnknownTransactionCommitResult','RetryableWriteError']});
        a.equal(records[0].transactionOutcome,'potentially-unknown');
        a.ok(sameTransaction(records[0],records[1]));
        a.notEqual(records[0].request,records[1].request);
        a.equal(monitor.ledger.require(records[1],['commitTransaction'])[0].request,'1:2');
        a.ok(!JSON.stringify(lines).includes('private-'));
        a.equal(state.evidenceError,undefined);
      });
    },
    'unavailable failure metadata':()=>a.deepEqual(
      settlementEvidence('commitTransaction',false,{}),
      {failure:{classification:null,code:null,codeName:null,labels:null},reply:null,transactionOutcome:'potentially-unknown'}),
    'clean commit':()=>{
      const evidence=settlementEvidence('commitTransaction',true,{reply:{ok:1}});
      a.equal(evidence.transactionOutcome,'clean-commit-reply');
      a.ok(acceptedCommand({command:'commitTransaction',success:true,...evidence}));
    },
    'write-concern error retains only allowlisted fields':()=>{
      const evidence=settlementEvidence('commitTransaction',true,{reply:{ok:1,
        writeConcernError:{code:64,codeName:'WriteConcernFailed',errmsg:'private-detail'},
        errorLabels:['UnknownTransactionCommitResult','private-label']}});
      a.equal(evidence.reply.classification,'write-concern-error');
      a.equal(evidence.reply.error.code,64);
      a.deepEqual(evidence.reply.labels,['UnknownTransactionCommitResult']);
      a.equal(evidence.transactionOutcome,'potentially-unknown');
      a.ok(!acceptedCommand({command:'commitTransaction',success:true,...evidence}));
      a.ok(!JSON.stringify(evidence).includes('private-'));
    },
    'missing and malformed reply fail closed':()=>{
      for(const [reply,classification] of [[undefined,'unavailable'],[{},'malformed'],
        [{ok:'1'},'malformed'],[{ok:1,writeConcernError:null},'write-concern-error']]) {
        const evidence=settlementEvidence('commitTransaction',true,{reply});
        a.equal(evidence.reply.classification,classification);
        a.ok(!acceptedCommand({command:'commitTransaction',success:true,...evidence}));
      }
    },
    'clean unrelated commit cannot resolve failed target':()=>{
      const ledger=transactionEvidence(), target={label:'B-revoke',session:'x',txn:'1',command:'commitTransaction'};
      ledger.start('target',target);
      ledger.settle('target',false,settlementEvidence(target.command,false,{}));
      ledger.start('other',{...target,txn:'2'});
      ledger.settle('other',true,settlementEvidence(target.command,true,{reply:{ok:1}}));
      a.throws(()=>ledger.require(target,[target.command]),/Missing correlated/);
    },
    'abort requires affirmative clean reply':()=>{
      for(const [reply,accepted] of [[{ok:1},true],[undefined,false],
        [{ok:1,writeConcernError:{code:64}},false]]) {
        const evidence=settlementEvidence('abortTransaction',true,{reply});
        a.equal(acceptedCommand({command:'abortTransaction',success:true,...evidence}),accepted);
        a.equal(evidence.transactionOutcome,accepted?'clean-abort-reply':'potentially-unknown');
      }
    },
  });
}

async function main() {
  a.ok(modes.includes(mode),'Select an explicit execution mode');
  if(mode==='offline') {await guardedOffline();return;}
  const baseline=readEnrollment();
  const t=linked(baseline);
  preflight(t);pass('I01');
  if(mode!=='admission') {
    const clauses={live:'LIVE',restart:'RESTART',cleanup:'CLEANUP','post-cleanup':'POST-CLEANUP'};
    const permitPath=root+'/evidence/execution-'+mode+'.json';
    a.equal(hash(permitPath),process.env.CPIS_EXEC_PERMIT_SHA256);
    const permit=JSON.parse(fs.readFileSync(permitPath));
    a.deepEqual([permit.task,permit.mode,permit.pin,permit.artifact],
      ['MB010-A',clauses[mode],pin,hash(__filename)]);
    a.equal(permit.authorization,process.env.CPIS_EXEC_AUTH);
    a.ok(/^MB010-A-DB-AUTH-[A-Z0-9-]+$/.test(permit.authorization));
    if(mode!=='live') {
      a.equal(permit.manifestSha256,manifestHash);
      a.deepEqual(permit.priorLive,{manifest:manifestHash,harness:hash(__filename),
        completion:'teardown-complete',observedExitCode:0});
    }
    if(mode==='post-cleanup') {
      const completion=root+'/evidence/mb010-a-db-r01-cleanup.jsonl';
      a.equal(hash(completion),permit.cleanupJournalSha256);
      a.equal(permit.observedCleanupExitCode,0);
      const finished=lastComplete(fs.readFileSync(completion));
      a.deepEqual([finished.pin,finished.manifestHash,finished.deleted],[pin,manifestHash,[11,4]]);
    }
  }
  processPin(t);pass('I02');
  const mf=root+'/evidence/mb010-a-db-r01.jsonl';
  watchdog=armWatchdog(execution,code=>process.exit(code));
  removeSignalHandlers=installSignalHandlers();
  if(mode==='admission') {
    for(const role of ['runner','cleaner']) {
      await managed(async clean=>{
        const d=await connect(t,role,clean);
        const session=await mongo.startSession();
        clean.push(()=>session.endSession());
        await session.withTransaction(async()=>{
          a.ok(session.inTransaction());
          for(const c of [d.rows,d.audits]) a.equal(await c.countDocuments({}, {session,maxTimeMS:3000}),0);
        });
        console.log(role+' authenticated primary, exact privileges/indexes, empty read-only transaction PASS');
      });
    }
    requireHealthy();pass('I03');
    console.log('Both collections empty; I04 remains pending');
    return;
  }
  return managed(async clean=>{
    const d=await connect(t,mode==='cleanup'?'cleaner':'runner',clean);
    pass('I03');
    if(mode==='live') return live(d,clean,t,mf);
    if(mode==='restart') {
      await counts(d,4,11);
      const expected=manifestAt(mf);
      a.deepEqual(encodePair(await pair(d,expected[0].row._id)),encodePair(expected[0]));
      requireHealthy();
      console.log('R03 PASS; R01 and R02 require external shutdown and linked enrollment evidence');
    }
    if(mode==='cleanup') return cleanup(d,mf);
    if(mode==='post-cleanup') {manifestAt(mf);await counts(d,0,0);requireHealthy();pass('Z01');pass('Z02');}
  });
}
main().then(completion=>{
  finalize(completion);
  requireHealthy();
  console.log(mode+' execution complete; external exit-status acceptance required');
}).catch(e=>{
  process.exitCode=1;
  closeAdmission(rawUnknown(e)?'unknown outcome':'verification failed');
  record('failed',{...classification(e),outcome:rawUnknown(e)?'potentially-unknown':'requires-reconciliation'});
  closeJournal();
  console.error(mode||'no-mode',classification(e),mode==='offline'?e.stack:'');
}).finally(()=>{removeSignalHandlers?.();clearTimeout(watchdog);});
