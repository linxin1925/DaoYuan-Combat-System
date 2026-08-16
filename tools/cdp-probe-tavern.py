#!/usr/bin/env python3
"""Read-only probe of the local SillyTavern runtime through the CDP relay.

Uses the persistent relay (127.0.0.1:9333) so Chrome's "Allow remote
debugging?" dialog is only approved once per browser instance.

Usage: python3 tools/cdp-probe-tavern.py [--port PORT]
"""

import json
import socket
import sys

RELAY_HOST = "127.0.0.1"
RELAY_PORT = 9333
TAVERN_URL_PREFIX = "http://127.0.0.1:8000"


def relay_send(method, params=None, session_id=None, msg_id=None):
    payload = {"id": msg_id, "method": method}
    if params is not None:
        payload["params"] = params
    if session_id:
        payload["sessionId"] = session_id
    s = socket.create_connection((RELAY_HOST, RELAY_PORT), timeout=5)
    s.sendall((json.dumps(payload) + "\n").encode())
    s.settimeout(120)
    try:
        buf = b""
        while True:
            d = s.recv(65536)
            if not d:
                raise ConnectionError("relay closed without a response")
            buf += d
            while b"\n" in buf:
                line, _, buf = buf.partition(b"\n")
                line = line.strip()
                if not line:
                    continue
                msg = json.loads(line)
                if msg.get("id") == msg_id:
                    return msg
    finally:
        s.close()


def main():
    r = relay_send("Target.getTargets", msg_id=1)
    tavern = None
    for t in r["result"]["targetInfos"]:
        if t["type"] == "page" and t["url"].startswith(TAVERN_URL_PREFIX):
            tavern = t
            break
    if not tavern:
        print(json.dumps({"error": "no tavern page found"}, ensure_ascii=False))
        return 1

    attach = relay_send("Target.attachToTarget", {"targetId": tavern["targetId"], "flatten": True}, msg_id=2)
    sid = attach["result"]["sessionId"]

    expr = r"""(() => {
      const safe = (fn) => { try { return fn(); } catch(e) { return 'ERR:' + e.message; } };
      return {
        href: location.href,
        title: document.title,
        TavernHelper: typeof TavernHelper !== 'undefined' ? 'yes' : 'no',
        Mvu: typeof Mvu !== 'undefined' ? 'yes' : 'no',
        jQuery: typeof $ !== 'undefined' ? $.fn.jquery : 'no',
        iframes: document.querySelectorAll('iframe').length,
        mes_count: document.querySelectorAll('.mes').length,
      };
    })()"""
    res = relay_send("Runtime.evaluate", {
        "expression": expr,
        "returnByValue": True,
        "awaitPromise": True,
    }, session_id=sid, msg_id=999)
    if "error" in res:
        print(json.dumps({"error": res["error"]}, ensure_ascii=False))
        return 1
    out = {"target": tavern["targetId"], "url": tavern["url"], "runtime": res.get("result", {}).get("result", {}).get("value")}
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
