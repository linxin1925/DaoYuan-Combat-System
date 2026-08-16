#!/usr/bin/env python3
"""Persistent CDP bridge so the Chrome "Allow remote debugging?" dialog is
approved only once per browser instance.

Chrome 144+ shows the dialog for every NEW WebSocket connection. This daemon
opens ONE connection to Chrome and multiplexes commands from local clients,
so subsequent probes reuse the approved session and never re-prompt.

Usage:
  python3 tools/cdp-relay.py start     # start detached daemon (default)
  python3 tools/cdp-relay.py status    # show relay / Chrome health
  python3 tools/cdp-relay.py stop      # stop the daemon
  python3 tools/cdp-relay.py send '{"method":"Target.getTargets"}'

Protocol on 127.0.0.1:9333 (JSON lines, both directions):
  client -> {"id": 1, "method": "...", "params": {...}, "sessionId": "..."}
  relay  -> {"id": 1, "result": {...}}  or  {"id": 1, "error": {...}}
  relay  -> {"method": "...", "params": {...}, "sessionId": "..."}  (events)
"""

import json
import os
import socket
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import CDP

RELAY_HOST = "127.0.0.1"
RELAY_PORT = 9333
PID_FILE = "/tmp/cdp-relay.pid"
LOG_FILE = "/tmp/cdp-relay.log"


class Relay:
    def __init__(self):
        self.cdp = CDP()
        self.pending = {}
        self.lock = threading.Lock()
        self.id_counter = 0
        self.event_clients = set()
        self.event_lock = threading.Lock()

    def _dispatch(self, msg):
        mid = msg.get("id")
        if mid is not None:
            waiter = None
            with self.lock:
                waiter = self.pending.pop(mid, None)
            if waiter:
                waiter[0].set_result(msg)
        else:
            line = json.dumps(msg, ensure_ascii=False) + "\n"
            with self.event_lock:
                for c in list(self.event_clients):
                    try:
                        c.sendall(line.encode())
                    except Exception:
                        self.event_clients.discard(c)

    def _reader(self):
        try:
            while True:
                opcode, payload = self.cdp.recv_frame()
                if opcode == 8:
                    raise ConnectionError("Chrome closed the WebSocket")
                if opcode != 1:
                    continue
                self._dispatch(json.loads(payload))
        except Exception as e:
            print(f"READER DIED: {e}", flush=True)
            with self.lock:
                for waiter in self.pending.values():
                    waiter[0].set_result({"error": {"message": f"relay lost Chrome: {e}"}})
                self.pending.clear()
            os._exit(2)

    def handle_client(self, conn):
        buf = b""
        conn.settimeout(None)
        try:
            with self.event_lock:
                self.event_clients.add(conn)
            while True:
                d = conn.recv(65536)
                if not d:
                    break
                buf += d
                while b"\n" in buf:
                    line, _, buf = buf.partition(b"\n")
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        req = json.loads(line)
                    except Exception:
                        conn.sendall((json.dumps({"error": {"message": "bad json"}}) + "\n").encode())
                        continue
                    mid = req.get("id")
                    if mid is None:
                        with self.lock:
                            self.id_counter += 1
                            mid = self.id_counter
                    done = threading.Event()
                    fut = _Future(done)
                    with self.lock:
                        self.pending[mid] = (fut, time.time())
                    try:
                        self.cdp.send_frame(
                            1,
                            json.dumps(
                                {
                                    "id": mid,
                                    "method": req["method"],
                                    **({"params": req["params"]} if req.get("params") is not None else {}),
                                    **({"sessionId": req["sessionId"]} if req.get("sessionId") else {}),
                                }
                            ).encode(),
                        )
                    except Exception as e:
                        with self.lock:
                            self.pending.pop(mid, None)
                        conn.sendall((json.dumps({"id": mid, "error": {"message": str(e)}}) + "\n").encode())
                        continue
                    if not done.wait(120):
                        with self.lock:
                            self.pending.pop(mid, None)
                        conn.sendall((json.dumps({"id": mid, "error": {"message": "relay timeout"}}) + "\n").encode())
                        continue
                    conn.sendall((json.dumps(fut.result, ensure_ascii=False) + "\n").encode())
        except Exception:
            pass
        finally:
            with self.event_lock:
                self.event_clients.discard(conn)
            conn.close()

    def serve_forever(self):
        srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        srv.bind((RELAY_HOST, RELAY_PORT))
        srv.listen(16)
        threading.Thread(target=self._reader, daemon=True).start()
        print(f"READY relay=127.0.0.1:{RELAY_PORT} chrome_ws={self.cdp.sock.getpeername()}", flush=True)
        while True:
            conn, _ = srv.accept()
            threading.Thread(target=self.handle_client, args=(conn,), daemon=True).start()


class _Future:
    def __init__(self, done):
        self.done = done
        self.result = None

    def set_result(self, r):
        self.result = r
        self.done.set()


def start_daemon():
    if os.path.exists(PID_FILE):
        pid = open(PID_FILE).read().strip()
        if pid:
            try:
                os.kill(int(pid), 0)
                print(f"relay already running (pid {pid})")
                return
            except (OSError, ValueError):
                pass
    pid = os.fork()
    if pid > 0:
        print(f"relay started (pid {pid}), log: {LOG_FILE}")
        return
    os.setsid()
    pid2 = os.fork()
    if pid2 > 0:
        os._exit(0)
    log = open(LOG_FILE, "a", buffering=1)
    os.dup2(log.fileno(), sys.stdout.fileno())
    os.dup2(log.fileno(), sys.stderr.fileno())
    open(PID_FILE, "w").write(str(os.getpid()))
    try:
        Relay().serve_forever()
    except Exception as e:
        print(f"relay died: {e}", flush=True)
        os._exit(1)


def stop_daemon():
    if not os.path.exists(PID_FILE):
        print("relay not running")
        return
    pid = open(PID_FILE).read().strip()
    os.kill(int(pid), 15)
    os.unlink(PID_FILE)
    print(f"relay stopped (pid {pid})")


def status():
    import urllib.request

    relay_ok = False
    try:
        with socket.create_connection((RELAY_HOST, RELAY_PORT), timeout=1):
            relay_ok = True
    except Exception:
        pass
    chrome_ok = False
    try:
        with socket.create_connection(("127.0.0.1", 9222), timeout=1):
            chrome_ok = True
    except Exception:
        pass
    print(f"relay(9333): {'UP' if relay_ok else 'DOWN'}  chrome(9222): {'UP' if chrome_ok else 'DOWN'}")
    return relay_ok and chrome_ok


def send_one(req_json):
    try:
        s = socket.create_connection((RELAY_HOST, RELAY_PORT), timeout=5)
    except OSError as e:
        print(f"relay is down ({e}); start it with: python3 tools/cdp-relay.py foreground", file=sys.stderr)
        sys.exit(1)
    s.sendall((req_json.strip() + "\n").encode())
    s.settimeout(60)
    data = b""
    while True:
        d = s.recv(65536)
        if not d:
            break
        data += d
        if b"\n" in data:
            break
    s.close()
    print(data.decode(errors="replace").strip())


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "start"
    if cmd == "foreground":
        try:
            Relay().serve_forever()
        except Exception as e:
            print(f"relay died: {e}", flush=True)
            sys.exit(1)
    elif cmd == "start":
        start_daemon()
    elif cmd == "stop":
        stop_daemon()
    elif cmd == "status":
        status()
    elif cmd == "send":
        send_one(sys.argv[2])
    else:
        print(__doc__)
