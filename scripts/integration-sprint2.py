#!/usr/bin/env python3
"""Run against isolated test Compose stack; creates synthetic snapshots only."""
import concurrent.futures
import csv
import http.cookiejar
import io
import json
import os
import subprocess
import urllib.error
import urllib.request

BASE = os.environ.get('IKLIM_TEST_API','http://127.0.0.1:13000')
DB = os.environ.get('IKLIM_TEST_DB','postgres://iklim:iklim@localhost:15432/iklimtrace')
def client(): return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(c,path,body=None,expected=200):
    payload=json.dumps(body).encode() if body is not None else None
    req=urllib.request.Request(BASE+path,payload,{'Content-Type':'application/json'})
    try:
        with c.open(req,timeout=40) as response: status,response_body=response.status,response.read()
    except urllib.error.HTTPError as exc: status,response_body=exc.code,exc.read()
    assert status==expected,(path,status,response_body)
    return response_body

def login(name):
    c=client();call(c,'/api/v1/session',{'username':name,'password':'demo-'+name},201);return c

def jsoncall(c,path,body=None,expected=200):return json.loads(call(c,path,body,expected))

def script(name,*args):
    env={**os.environ,'DATABASE_URL':DB}
    return subprocess.check_output(['npx','tsx',name,*args],env=env,text=True)

anonymous=client();call(anonymous,'/api/v1/inventory?mode=synthetic',expected=401)
officer,reviewer,analyst=login('officer'),login('reviewer'),login('analyst')
call(analyst,'/api/v1/imports',{'sourceId':'dosm_ghg','mode':'synthetic'},403)
call(officer,'/api/v1/snapshots',expected=200)
call(officer,'/api/v1/audit',expected=403)
assert isinstance(jsoncall(reviewer,'/api/v1/audit'),list)
call(analyst,'/api/v1/inventory?mode=synthetic&fromYear=0000',expected=400)
call(analyst,'/api/v1/inventory?mode=synthetic&snapshotId=',expected=400)
revision=json.loads(script('scripts/create-test-revision.ts'))
assert revision['state']=='READY_FOR_REVIEW'
id=revision['snapshotId']
call(reviewer,f'/api/v1/snapshots/{id}/submit',{},403)
call(officer,f'/api/v1/snapshots/{id}/approve',{},403)
call(officer,f'/api/v1/snapshots/{id}/submit',{},201)
assert 'Distinct reviewer check passed' in script('scripts/test-self-review.ts',id)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
    def approve(_):
        try:
            req=urllib.request.Request(BASE+f'/api/v1/snapshots/{id}/approve',b'{}',{'Content-Type':'application/json'})
            with reviewer.open(req,timeout=40) as response:return response.status
        except urllib.error.HTTPError as exc:return exc.code
    assert sorted(executor.map(approve,range(2)))==[201,409]
active=jsoncall(analyst,'/api/v1/inventory?mode=synthetic')
assert active['snapshot']['id']==id
blocked=json.loads(script('scripts/create-test-revision.ts','--blocked'))
assert blocked['state']=='BLOCKED'
call(officer,"/api/v1/snapshots/"+blocked['snapshotId']+"/submit",{},409)
call(reviewer,"/api/v1/snapshots/"+blocked['snapshotId']+"/approve",{},409)
assert jsoncall(analyst,'/api/v1/inventory?mode=synthetic')['snapshot']['id']==id
rejected=json.loads(script('scripts/create-test-revision.ts'))['snapshotId']
call(officer,f'/api/v1/snapshots/{rejected}/submit',{},201)
call(reviewer,f'/api/v1/snapshots/{rejected}/reject',{},400)
call(reviewer,f'/api/v1/snapshots/{rejected}/reject',{'reason':'Demo review finding'},201)
assert jsoncall(analyst,'/api/v1/inventory?mode=synthetic')['snapshot']['id']==id
assert jsoncall(analyst,'/api/v1/inventory?mode=published')['snapshot'] is None
call(analyst,f'/api/v1/inventory?mode=published&snapshotId={id}',expected=404)
selected=jsoncall(analyst,f'/api/v1/inventory?mode=synthetic&snapshotId={id}&fromYear=2023&toYear=2023')
assert len(selected['observations'])==5 and not any(o['source'] in ('net','lulucf') for o in selected['observations'])
export=call(analyst,f'/api/v1/inventory/export?mode=synthetic&snapshotId={id}&fromYear=2023&toYear=2023').decode()
rows=list(csv.DictReader(io.StringIO(export)));assert len(rows)==5 and all(r['snapshot_id']==id and r['mode']=='synthetic' and r['unit']=='Gg CO2e' for r in rows)
assert export==call(analyst,f'/api/v1/inventory/export?mode=synthetic&snapshotId={id}&fromYear=2023&toYear=2023').decode()
filtered=list(csv.DictReader(io.StringIO(call(analyst,f'/api/v1/inventory/export?mode=synthetic&snapshotId={id}&category=energy').decode())))
assert len(filtered)==3 and all(row['category']=='energy' for row in filtered)
call(analyst,'/api/v1/inventory?mode=synthetic&category=invalid',expected=400)
# The previously approved browser snapshot remains readable by its pinned ID after the active pointer moves.
old=[x for x in jsoncall(officer,'/api/v1/snapshots') if x['state']=='PUBLISHED' and x['id']!=id][0]
assert jsoncall(analyst,f"/api/v1/inventory?mode=synthetic&snapshotId={old['id']}")['snapshot']['id']==old['id']
call(analyst,'/api/v1/logout',{},201);call(analyst,'/api/v1/inventory?mode=synthetic',expected=401)
print('Sprint 02 integration passed: auth, role denial, self-review, concurrent approval, isolated modes, pinned history and deterministic export')
