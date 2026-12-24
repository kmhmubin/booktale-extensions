#!/usr/bin/env python3
"""Check index.json lists every plugin with its current bytes and icon (run before pushing; CI runs it too).

A plugin edited without re-running `booktale-cli plugins-index` fails here: the app refuses code whose sha256
doesn't match the signed index.
"""
import hashlib
import json
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parent.parent
index = json.loads((root / "index.json").read_text())
listed = {e["url"]: e for e in index["plugins"]}
errors = []
for f in sorted(root.glob("*.js")):
    e = listed.pop(f.name, None)
    if e is None:
        errors.append(f"{f.name}: not in index.json")
    elif hashlib.sha256(f.read_bytes()).hexdigest() != e["sha256"]:
        errors.append(f"{f.name}: changed since index.json was signed")
    elif e.get("icon") and not (root / e["icon"]).exists():
        errors.append(f"{f.name}: missing {e['icon']}")
errors += [f"{u}: listed but missing" for u in listed]
if not (root / "index.json.sig").exists():
    errors.append("index.json.sig missing")
print("\n".join(errors) or f"index.json OK ({len(index['plugins'])} plugins)")
sys.exit(1 if errors else 0)
