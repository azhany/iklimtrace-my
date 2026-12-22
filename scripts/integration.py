#!/usr/bin/env python3
"""Exercise Sprint 01 import through the authenticated local API."""
import http.cookiejar
import json
import os
import urllib.request
import urllib.error
BASE = os.environ.get('IKLIM_TEST_API','http://127.0.0.1:3000')
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def request(path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data, {'Content-Type':'application/json'})
    with client.open(req, timeout=60) as response:return json.load(response)
assert request('/ready')['status']=='ready'
request('/api/v1/session',{'username':'officer','password':'demo-officer'})
assert request('/api/v1/sources')[0]['id']=='dosm_ghg'
body={'sourceId':'dosm_ghg','mode':'synthetic'}
a,b=request('/api/v1/imports',body),request('/api/v1/imports',body)
assert a['snapshotId']==b['snapshotId'] and b['reused'] and a['validRows']==17
assert request('/api/v1/imports/'+b['runId'])['state']=='SUCCEEDED'
assert len(request('/api/v1/snapshots/'+b['snapshotId']+'/findings'))==4
try:
    request('/api/v1/imports',{'sourceId':'dosm_ghg'});raise AssertionError('Missing mode accepted')
except urllib.error.HTTPError as exc:assert exc.code==400
print('Sprint 01 integration passed: readiness, registry, authenticated fixture import, idempotency and findings')
