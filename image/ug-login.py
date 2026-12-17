#!/usr/bin/env python3
"""Web UI login service for Transmission for UGOS (127.0.0.1:9093, behind nginx).

The login is never part of docker-compose.yaml: the user creates it in the web
UI on first launch, and Transmission's settings.json only ever holds the salted
SHA-1 hash Transmission itself uses ("{" + sha1(password + salt) + salt).

  GET  /status  {"setup": bool}
  POST /setup   {"username","password"}                          first login only
  POST /change  {"username","password","new_username","new_password"}
  GET  /auth    nginx auth_request for every RPC call: checks the Basic
                credentials and locks a client address out for LOCK_SECONDS
                after MAX_FAILURES wrong sign-ins within WINDOW_SECONDS.
"""
import base64, hashlib, json, os, secrets, subprocess, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SETTINGS = '/config/settings.json'
MARKER = '/config/.ug-login-set'
SERVICE = '/run/service/svc-transmission'
MAX_FAILURES, WINDOW_SECONDS, LOCK_SECONDS = 10, 15 * 60, 15 * 60
SALT_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789./'

lock = threading.Lock()          # serializes setup/change
fail_lock = threading.Lock()     # protects failures/locked_until
failures: dict[str, list[float]] = {}
locked_until: dict[str, float] = {}
_cache = {'mtime': None, 'user': '', 'hash': ''}


def log(msg):
    print(f'[ug-login] {msg}', flush=True)


def hash_password(pw: str) -> str:
    salt = ''.join(secrets.choice(SALT_CHARS) for _ in range(8))
    return '{' + hashlib.sha1((pw + salt).encode()).hexdigest() + salt


def check_password(pw: str, stored: str) -> bool:
    if len(stored) != 49 or not stored.startswith('{'):
        return False
    salt = stored[41:]
    digest = hashlib.sha1((pw + salt).encode()).hexdigest()
    return secrets.compare_digest(digest, stored[1:41])


def is_setup() -> bool:
    return os.path.exists(MARKER)


def credentials():
    st = os.stat(SETTINGS)
    if _cache['mtime'] != st.st_mtime_ns:
        with open(SETTINGS) as f:
            s = json.load(f)
        _cache.update(mtime=st.st_mtime_ns, user=s.get('rpc-username', ''), hash=s.get('rpc-password', ''))
    return _cache['user'], _cache['hash']


def valid(username: str, password: str):
    if not isinstance(username, str) or not 1 <= len(username) <= 64 or ':' in username \
            or any(ord(c) < 32 or ord(c) == 127 for c in username):
        return 'invalid_username'
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        return 'weak_password'
    return None


# --- brute-force protection ------------------------------------------------
def lock_remaining(ip: str) -> int:
    with fail_lock:
        left = locked_until.get(ip, 0) - time.time()
        return int(left) + 1 if left > 0 else 0


def record_failure(ip: str):
    now = time.time()
    with fail_lock:
        recent = [t for t in failures.get(ip, []) if now - t < WINDOW_SECONDS] + [now]
        failures[ip] = recent
        if len(recent) >= MAX_FAILURES:
            locked_until[ip] = now + LOCK_SECONDS
            failures.pop(ip, None)
            log(f'{ip}: {MAX_FAILURES} failed sign-ins, locked for {LOCK_SECONDS // 60} minutes')


def record_success(ip: str):
    with fail_lock:
        failures.pop(ip, None)


def basic_auth(header: str):
    if not header or not header.lower().startswith('basic '):
        return None
    try:
        user, _, pw = base64.b64decode(header[6:].strip()).decode('utf-8').partition(':')
        return user, pw
    except Exception:
        return ('', '\0')  # malformed: counts as a wrong sign-in


def credentials_ok(user: str, pw: str) -> bool:
    cur_user, cur_hash = credentials()
    return secrets.compare_digest(user.encode(), cur_user.encode()) and check_password(pw, cur_hash)


# --- applying a new login ----------------------------------------------------
def s6(*args):
    subprocess.run(['s6-svc', *args, SERVICE], check=True, timeout=60)


def write_login(username: str, password: str):
    """Stop Transmission (it rewrites settings.json on exit), write, start."""
    s6('-wD', '-T', '30000', '-d')
    try:
        st = os.stat(SETTINGS)
        with open(SETTINGS) as f:
            s = json.load(f)
        s['rpc-authentication-required'] = True
        s['rpc-username'] = username
        s['rpc-password'] = hash_password(password)
        tmp = SETTINGS + '.ug-login-tmp'
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, 'w') as f:
            json.dump(s, f, indent=4)
        os.chown(tmp, st.st_uid, st.st_gid)
        os.replace(tmp, SETTINGS)
    finally:
        s6('-u')


class Handler(BaseHTTPRequestHandler):
    server_version = 'ug-login'
    sys_version = ''

    def log_message(self, *a):
        pass

    @property
    def ip(self):
        return self.headers.get('X-Real-IP') or self.client_address[0]

    def reply(self, code, body=None, headers=()):
        data = json.dumps(body).encode() if body is not None else b''
        self.send_response(code)
        for k, v in headers:
            self.send_header(k, v)
        self.send_header('Cache-Control', 'no-store')
        if body is not None:
            self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def locked(self):
        left = lock_remaining(self.ip)
        if left:
            self.reply(429, {'error': 'locked', 'retry_after': left}, [('Retry-After', str(left))])
        return left

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n > 4096:
            return None
        try:
            data = json.loads(self.rfile.read(n) or b'{}')
            return data if isinstance(data, dict) else None
        except ValueError:
            return None

    def do_GET(self):
        if self.path == '/status':
            return self.reply(200, {'setup': is_setup()})
        if self.path == '/auth':
            return self.auth()
        self.reply(404, {'error': 'not_found'})

    def auth(self):
        # nginx auth_request only understands 2xx, 401 and 403: other outcomes
        # are 403 with X-UG-Error, which nginx turns into 429 / 503.
        if not is_setup():
            return self.reply(403, None, [('X-UG-Error', 'setup_required')])
        left = lock_remaining(self.ip)
        if left:
            return self.reply(403, None, [('X-UG-Error', 'locked'), ('X-UG-Retry', str(left))])
        creds = basic_auth(self.headers.get('Authorization', ''))
        challenge = [] if self.headers.get('X-UG-Quiet') else [('WWW-Authenticate', 'Basic realm="Transmission"')]
        if creds is None:
            return self.reply(401, None, challenge)
        if credentials_ok(*creds):
            record_success(self.ip)
            return self.reply(204)
        record_failure(self.ip)
        self.reply(401, None, challenge)

    def do_POST(self):
        if self.path not in ('/setup', '/change'):
            return self.reply(404, {'error': 'not_found'})
        if self.locked():
            return
        b = self.body()
        if b is None:
            return self.reply(400, {'error': 'bad_request'})
        if self.path == '/setup':
            user, pw = b.get('username'), b.get('password')
            err = valid(user, pw)
            if err:
                return self.reply(400, {'error': err})
            with lock:
                if is_setup():
                    return self.reply(409, {'error': 'already_setup'})
                write_login(user, pw)
                os.close(os.open(MARKER, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600))
            log(f'web UI login created from {self.ip}')
            return self.reply(200, {'ok': True})
        # /change
        if not is_setup():
            return self.reply(409, {'error': 'setup_required'})
        user, pw = b.get('username'), b.get('password')
        if not isinstance(user, str) or not isinstance(pw, str) or not credentials_ok(user, pw):
            record_failure(self.ip)
            return self.reply(401, {'error': 'wrong_credentials'})
        record_success(self.ip)
        new_user, new_pw = b.get('new_username'), b.get('new_password')
        err = valid(new_user, new_pw)
        if err:
            return self.reply(400, {'error': err})
        with lock:
            write_login(new_user, new_pw)
        log(f'web UI login changed from {self.ip}')
        self.reply(200, {'ok': True})


if __name__ == '__main__':
    ThreadingHTTPServer.daemon_threads = True
    ThreadingHTTPServer(('127.0.0.1', 9093), Handler).serve_forever()
