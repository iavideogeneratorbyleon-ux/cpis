import hashlib
import json
import os
import pathlib
import signal
import stat
import subprocess
import sys
import time

ROOT = pathlib.Path('/private/tmp/cpis-mb010-a-rs001')
WORK = pathlib.Path('/Users/leonsuarez/Desktop/cpis-codex-mb010')
NODE = '/Users/leonsuarez/.nvm/versions/node/v26.13.0/bin/node'
HARNESS = ROOT/'review/cleanup-verification.cjs'
EVIDENCE = ROOT/'evidence'
PERMIT = EVIDENCE/'execution-cleanup.json'
JOURNAL = EVIDENCE/'mb010-a-db-r01-cleanup.jsonl'
AUTH = 'MB010-A-DB-AUTH-007'
LIVE = '870b7d386379bc494338994fc10f0f7a94cbfe18812b949b97236683aba7b36d'
PRODUCER = 'f3deceab0664d732f017387a83c130e175d4ed37227ee0a7ae32d9f388004bdb'
EXECUTOR = '4835548edae854f56e409486c468beda805cf1a6827714c751b5e3d9e31f252f'
LINK = 'fc681300eef7a9aa663b60fe8c39da500e7c4e9b2a967b256418fe5b1d84c95d'
RESTART = '29924109e2223c94f4eeaea56a9d3bfeda3311ab5509c3d3a549fb7a194adade'
ORIGINAL_PIN = 'be74fcb2a2bf6b2186081ce70487043e5b3cef8d6df2711dd7825df5e23eaec2'
BIN = pathlib.Path('/usr/local/Cellar/mongodb-community/8.2.2/bin/mongod')
CFG = ROOT/'config/mongod.yml'
PINS = {
    HARNESS: EXECUTOR,
    ROOT/'review/live-verification.cjs': PRODUCER,
    ROOT/'review/live-verification.original.cjs':
        'f0576aa9f32745aec85e8e7ec4e4e869e4140ebf940def11544284d82f6fe2eb',
    ROOT/'review/provision.cjs':
        'd7b7227824113a6d2afaa129334cdaeceda7b7ce019bd7f22291a25bf4f566b1',
    EVIDENCE/'enrollment.json': ORIGINAL_PIN,
    EVIDENCE/'restart-enrollment.json': LINK,
    EVIDENCE/'mb010-a-db-r01.jsonl': LIVE,
    EVIDENCE/'execution-live.json':
        '71c14d119eecc2d5bb6a412596f3e9e4a73a5e8ce27db59d40e0aafe159390bc',
    EVIDENCE/'execution-restart.failed-001.json':
        '22eeccc0f602e873fe72276bed730cae28b4271aa9c32f6f088759e6d5203b93',
    EVIDENCE/'execution-restart.json': RESTART,
    BIN: '8a51e09a930279b1feb49b6badae34d28a635c13c2c79f03102e53300bfe8460',
    CFG: '4bfd07e309b2bdc81cf0ff9c3dee0f47e2c96044e2ce8d75b815e0ee2a82d320',
}
PAYLOAD = {
    'task': 'MB010-A', 'mode': 'CLEANUP', 'pin': LINK,
    'artifact': EXECUTOR, 'authorization': AUTH, 'manifestSha256': LIVE,
    'priorLive': {'manifest': LIVE, 'harness': PRODUCER,
                  'completion': 'teardown-complete', 'observedExitCode': 0},
    'priorRestart': {'task': 'MB010-A-DB-PERSIST-001-R1',
                     'authorization': 'MB010-A-DB-AUTH-004',
                     'permit': RESTART, 'observedExitCode': 0},
}
PERMIT_BYTES = (json.dumps(PAYLOAD, indent=2) + '\n').encode()
sha = lambda b: hashlib.sha256(b).hexdigest()


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def private_bytes(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as f:
        require(os.fstat(f.fileno()).st_mode & 0o170777 == 0o100600,
                'Evidence must be a regular mode-0600 file')
        return f.read()


def evidence_valid(data):
    require(data.endswith(b'\n'), 'Incomplete journal tail')
    rows = [json.loads(line) for line in data.splitlines()]
    require(bool(rows) and all(isinstance(row, dict) for row in rows),
            'Invalid journal')
    first, last = rows[0], rows[-1]
    require(all(first.get(k) == v for k, v in {
        'kind': 'start', 'task': 'MB010-A', 'authorization': AUTH,
        'pin': LINK, 'manifestHash': LIVE, 'executor': EXECUTOR,
        'priorLive': PAYLOAD['priorLive'], 'priorRestart': PAYLOAD['priorRestart'],
    }.items()), 'Journal header mismatch')
    require(all(last.get(k) == v for k, v in {
        'kind': 'complete', 'teardown': 'complete', 'pin': LINK,
        'manifestHash': LIVE, 'deleted': [11, 4],
    }.items()), 'Journal completion mismatch')
    commits = [row for row in rows if row.get('kind') == 'cleanup-commit']
    require(len(commits) == 1 and commits[0].get('deleted') == [11, 4]
            and commits[0].get('transaction') == last.get('transaction')
            and commits[0].get('commitRequest') == last.get('commitRequest')
            and bool(last.get('commitRequest')), 'Commit summary mismatch')
    require(not any(row.get('kind') in
                    ('complete', 'failed', 'interrupted', 'observation-deadline')
                    for row in rows[:-1]), 'Journal requires reconciliation')


def supervise(now, latched, prepare, spawn, finish, emit):
    """Execute the supervisor control flow through injected operations."""
    start = now()
    end = start + 329.086
    ready = start + 5.000
    child = None
    held = False

    def contain():
        if child.poll() is None:
            try:
                child.terminate()
            except ProcessLookupError:
                pass
        stop = min(hard, now() + 2.000)
        while child.poll() is None and now() < stop:
            try:
                child.wait(timeout=min(0.100, max(0, stop-now())))
            except subprocess.TimeoutExpired:
                pass
        if child.poll() is None:
            try:
                child.kill()
            except ProcessLookupError:
                pass
            if now() < reap:
                try:
                    child.wait(timeout=max(0, reap-now()))
                except subprocess.TimeoutExpired:
                    pass
        require(child.poll() is not None, 'Unreaped child')

    try:
        require(not latched(), 'Interrupted before preparation')
        spec = prepare(ready, latched, now)
        emit('Preflight passed; permit readback verified')
        launch = now()
        require(not latched(), 'Interrupted before launch')
        require(launch <= ready and end-launch >= 327.000,
                'Insufficient launch reserve; preserve permit')
        soft = min(launch+317.000, end-7.086)
        hard = min(launch+319.000, end-5.086)
        reap = min(launch+320.000, end-4.086)
        child = spawn(spec)
        while not latched() and now() < soft and child.poll() is None:
            try:
                child.wait(timeout=min(0.100, max(0, soft-now())))
            except subprocess.TimeoutExpired:
                pass
        held = bool(latched()) or now() >= soft
        if held:
            contain()
        emit(f'Harness exit {child.poll()}; interrupted or timed out: {held}')
        require(now() < end, 'Finalization deadline exceeded')
        finish(end, now)
        require(not held and not latched() and child.poll() == 0,
                'Execution held or child failed')
        require(now() < end, 'Finalization deadline exceeded')
        emit('Evidence captured; HOLD pending external transaction acceptance')
        require(not latched() and now() < end, 'Acceptance boundary exceeded')
        return 0
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        emit(f'HOLD: {type(error).__name__}: {error}')
        return 1
    finally:
        if child is not None and child.poll() is None and not held:
            try:
                contain()
            except (OSError, ValueError) as error:
                emit(f'HOLD: {type(error).__name__}: {error}')


def check_baseline(deadline, now, env):
    def call(*args):
        left = deadline-now()
        require(left > 0, 'Integrity deadline exceeded')
        return subprocess.check_output(args, cwd=WORK, env=env, timeout=left)

    def git(*args):
        return call('/usr/bin/git', *args)

    for path, digest in PINS.items():
        require(now() < deadline and sha(path.read_bytes()) == digest,
                'Pinned artifact mismatch: '+str(path))
    require(git('branch','--show-current').strip() ==
            b'feature/mb010-action-approval-revocation', 'Branch mismatch')
    require(git('rev-parse','HEAD').strip() ==
            b'bc79baf9f184cbfab3d8292054f6409fb14f82f5', 'HEAD mismatch')
    dev = git('for-each-ref','--format=%(refname) %(objectname)',
              'refs/heads','refs/remotes','refs/tags')
    require(sha(dev) ==
            '9f30e718c7b22b124d45f5a887aa9f3b61c652d8b573f54fcddbbfd98a4644fd',
            'Development refs mismatch')
    enrollment = json.loads((EVIDENCE/'enrollment.json').read_bytes())
    hashes = enrollment['sourceHashes']
    paths = sorted(k for k in hashes if k != 'AGENTS.md')
    status = git('status','--porcelain=v1','-z','-uall').split(b'\0')
    require(len(paths) == 11 and sorted(status) ==
            [b''] + [(' M '+k).encode() for k in paths]
            and all(sha((WORK/k).read_bytes()) == v for k,v in hashes.items()),
            'Source, worktree, or index mismatch')
    git('diff','--check')
    ps = lambda f: call('/bin/ps','-ww','-p','83480','-o',f+'=').decode().strip()
    require(ps('uid') == '501' and ps('lstart') == 'Mon Dec 14 05:02:44 2026'
            and ps('command') == str(BIN)+' --config '+str(CFG),
            'Process identity mismatch')
    lines = call('/usr/sbin/lsof','-nP','-iTCP:50694','-sTCP:LISTEN','-Fpcn').splitlines()
    require([x for x in lines if x.startswith((b'p',b'n'))] ==
            [b'p83480',b'n127.0.0.1:50694'], 'Listener mismatch')
    data = (ROOT/'data').stat()
    free = os.statvfs(ROOT)
    require((data.st_dev,data.st_ino) == (16777221,133183727)
            and free.f_bavail*free.f_frsize >= 4*1024**3
            and int(call('/usr/bin/du','-sk',str(ROOT)).split()[0]) <= 2097152
            and 0 < int(ps('rss')) <= 1572864, 'Data identity or resource mismatch')
    require(now() < deadline, 'Integrity deadline exceeded')


def operational():
    require(sys.argv[1:] == ['--execute',AUTH], 'No execution authorization supplied')
    env = {**os.environ,'LC_ALL':'C','GIT_OPTIONAL_LOCKS':'0','TSX_DISABLE_CACHE':'1'}
    for key in ('CPIS_OWNER_ID','CPIS_OWNER_API_KEY'):
        env.pop(key,None)
    received = []

    def on_signal(signum, _frame):
        if not received:
            received.append(signum)

    def absent():
        require(not any(os.path.lexists(x) for x in (PERMIT,JOURNAL)),
                'Cleanup destination already exists')

    def prepare(deadline, latched, now):
        absent()
        check_baseline(deadline,now,env)
        absent()
        require(not latched() and now() < deadline,'Permit preparation held')
        fd = os.open(PERMIT,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'wb') as f:
            f.write(PERMIT_BYTES)
            f.flush()
            os.fsync(f.fileno())
        actual = private_bytes(PERMIT)
        require(actual == PERMIT_BYTES and json.loads(actual) == PAYLOAD,
                'Permit readback mismatch')
        require(not os.path.lexists(JOURNAL), 'Cleanup journal already exists')
        return {**env,'CPIS_EXEC_AUTH':AUTH,'CPIS_EXEC_PERMIT_SHA256':sha(actual)}

    def spawn(child_env):
        return subprocess.Popen([NODE,'--import','tsx',str(HARNESS),'cleanup',LINK,LIVE],
                                cwd=WORK/'server',env=child_env)

    def finish(deadline, now):
        data = private_bytes(JOURNAL)
        print('journal SHA-256',sha(data),'bytes',len(data),'lines',data.count(b'\n'),flush=True)
        require(private_bytes(PERMIT) == PERMIT_BYTES,'Permit integrity mismatch')
        evidence_valid(data)
        check_baseline(deadline,now,env)

    def emit(message):
        print(message,flush=True)

    old = {sig:signal.signal(sig,on_signal) for sig in (signal.SIGINT,signal.SIGTERM)}
    try:
        started = time.monotonic()
        result = supervise(time.monotonic,lambda:bool(received),prepare,spawn,finish,emit)
        print('supervised elapsed s',round(time.monotonic()-started,3),flush=True)
        return result
    finally:
        for sig,handler in old.items():
            signal.signal(sig,handler)


if __name__ == '__main__':
    raise SystemExit(operational())
