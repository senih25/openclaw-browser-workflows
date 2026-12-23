#!/usr/bin/env python3
"""Unauthenticated HTTP probe for demonstrating OpenShell read-only policy enforcement."""

import sys
import urllib.error
import urllib.request

method = sys.argv[1].upper() if len(sys.argv) > 1 else "GET"
if method == "GET":
    url = "https://api.github.com/zen"
    body = None
elif method == "POST":
    # No GitHub credentials are sent. OpenShell should deny this before the
    # unauthenticated request reaches GitHub; without credentials, GitHub
    # cannot create an issue if the policy is misconfigured.
    url = "https://api.github.com/repos/octocat/hello-world/issues"
    body = b'{"title":"OpenShell policy verification probe"}'
else:
    raise SystemExit("Usage: python openshell-policy-probe.py GET|POST")

request = urllib.request.Request(
    url,
    data=body,
    method=method,
    headers={"Content-Type": "application/json", "User-Agent": "OpenShell-Policy-Probe"},
)

try:
    with urllib.request.urlopen(request, timeout=8) as response:
        print("HTTP", response.status)
        print(response.read(300).decode("utf-8", errors="replace"))
except urllib.error.HTTPError as exc:
    print("HTTP", exc.code)
    print(exc.read(600).decode("utf-8", errors="replace"))
except Exception as exc:
    print("ERROR", type(exc).__name__, str(exc))
