#!/usr/bin/env python3
"""Focused source-secret and local API boundary checks, not a security audit."""
import http.cookiejar
import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
IGNORE={'node_modules','.git','dist','__pycache__','test-results','playwright-report','artifacts','local-data'}
patterns=[re.compile(r'-----BEGIN ' + r'(?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),re.compile(r'\b'+'AKIA'+r'[A-Z0-9]{16}\b')]
for file in ROOT.rglob('*'):
 if not file.is_file() or any(part in IGNORE for part in file.relative_to(ROOT).parts) or file.suffix in {'.png','.zip','.jpg','.pdf'}:continue
 try:text=file.read_text(encoding='utf-8')
 except (UnicodeError,OSError):continue
 if any(p.search(text) for p in patterns):raise SystemExit(f'Potential private key or AWS access key in {file.relative_to(ROOT)}')
base=os.environ.get('IKLIM_TEST_API','http://127.0.0.1:13000')
client=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def request(path, body=None, origin=None):
 headers={'Content-Type':'application/json'}
 if origin:headers['Origin']=origin
 req=urllib.request.Request(base+path,json.dumps(body).encode() if body is not None else None,headers)
 try:
  with client.open(req,timeout=30) as response:return response.status,response.headers
 except urllib.error.HTTPError as exc:return exc.code,exc.headers
assert request('/api/v1/session',{'username':'officer','password':'demo-officer'},'https://attacker.invalid')[0]==401
status,headers=request('/api/v1/session',{'username':'officer','password':'demo-officer'})
assert status==201 and 'HttpOnly' in headers['Set-Cookie'] and 'SameSite=Strict' in headers['Set-Cookie']
assert request('/api/v1/imports',{'sourceId':'dosm_ghg','mode':'synthetic','url':'http://attacker.invalid'})[0]==400
assert request('/api/v1/imports',{'sourceId':'dosm_ghg','mode':'synthetic'},'https://attacker.invalid')[0]==403
assert request('/api/v1/snapshots/not-a-uuid/submit',{})[0]==400
assert request('/api/v1/session',{'username':'__proto__','password':'x'})[0]==401
print('Focused security checks passed: obvious key patterns, cookie flags, origin, source allowlist and ID validation')
