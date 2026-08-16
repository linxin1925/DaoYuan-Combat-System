#!/usr/bin/env python3
"""Minimal Chrome DevTools Protocol client (works with Chrome 144+ consent-port mode).

Chrome >=144 with "Allow remote debugging for this browser instance" enabled:
- HTTP discovery endpoints (/json/version, /json) return 404;
- the WebSocket endpoint ws://127.0.0.1:9222/devtools/browser/<any-uuid> still works;
- every NEW WebSocket connection pops the "Allow remote debugging?" dialog.

Prefer going through cdp-relay.py (one persistent connection) so the dialog
only needs to be approved once per browser instance.
"""

import base64
import json
import os
import socket
import struct
import time
import uuid


class CDP:
    def __init__(self, host="127.0.0.1", port=9222, endpoint=None, timeout=10):
        self.sock = socket.create_connection((host, port), timeout=timeout)
        self.buf = b""
        key = base64.b64encode(os.urandom(16)).decode()
        if endpoint is None:
            endpoint = f"/devtools/browser/{uuid.uuid4()}"
        req = (
            f"GET {endpoint} HTTP/1.1\r\n"
            f"Host: {host}:{port}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode())
        self._recv_http_upgrade(timeout)
        self.msg_id = 0

    def _recv_http_upgrade(self, timeout):
        deadline = time.time() + timeout
        while b"\r\n\r\n" not in self.buf and time.time() < deadline:
            d = self.sock.recv(4096)
            if not d:
                raise ConnectionError("closed during handshake")
            self.buf += d
        head, _, rest = self.buf.partition(b"\r\n\r\n")
        self.buf = rest
        if b"101" not in head.split(b"\r\n", 1)[0]:
            raise ConnectionError(f"handshake failed: {head!r}")

    def _read_exact(self, n):
        while len(self.buf) < n:
            d = self.sock.recv(65536)
            if not d:
                raise ConnectionError("connection closed")
            self.buf += d
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def recv_frame(self, timeout=None):
        self.sock.settimeout(timeout)
        b0 = self._read_exact(2)
        opcode = b0[0] & 0x0F
        masked = b0[1] & 0x80
        ln = b0[1] & 0x7F
        if ln == 126:
            ln = struct.unpack(">H", self._read_exact(2))[0]
        elif ln == 127:
            ln = struct.unpack(">Q", self._read_exact(8))[0]
        mask = self._read_exact(4) if masked else None
        payload = self._read_exact(ln) if ln else b""
        if mask:
            payload = bytes(c ^ mask[i % 4] for i, c in enumerate(payload))
        return opcode, payload

    def send_frame(self, opcode, payload=b""):
        header = bytes([0x80 | opcode])
        mask = os.urandom(4)
        ln = len(payload)
        if ln < 126:
            header += bytes([0x80 | ln])
        elif ln < 65536:
            header += bytes([0x80 | 126]) + struct.pack(">H", ln)
        else:
            header += bytes([0x80 | 127]) + struct.pack(">Q", ln)
        masked = bytes(c ^ mask[i % 4] for i, c in enumerate(payload))
        self.sock.sendall(header + mask + masked)

    def send(self, method, params=None, session_id=None, timeout=30):
        self.msg_id += 1
        msg = {"id": self.msg_id, "method": method}
        if params is not None:
            msg["params"] = params
        if session_id:
            msg["sessionId"] = session_id
        self.send_frame(1, json.dumps(msg).encode())
        return self.wait_response(self.msg_id, timeout)

    def wait_response(self, msg_id, timeout=None):
        while True:
            opcode, payload = self.recv_frame(timeout)
            if opcode == 8:
                raise ConnectionError("websocket closed by Chrome")
            if opcode != 1:
                continue
            data = json.loads(payload)
            if data.get("id") == msg_id:
                return data

    def evaluate(self, expression, session_id=None, timeout=15):
        r = self.send(
            "Runtime.evaluate",
            {"expression": expression, "returnByValue": True, "awaitPromise": True},
            session_id=session_id,
            timeout=timeout,
        )
        if "error" in r:
            return {"__error__": r["error"]}
        res = r.get("result", {})
        if "exceptionDetails" in res:
            return {
                "__exception__": res["exceptionDetails"].get("text"),
                "desc": (res.get("result", {}) or {}).get("description"),
            }
        return (res.get("result", {}) or {}).get("value")

    def close(self):
        try:
            self.send_frame(8, b"")
        except Exception:
            pass
        self.sock.close()
