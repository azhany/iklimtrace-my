#!/usr/bin/env python3
"""Exercise the electricity service against the disposable Compose stack."""
import csv
import http.cookiejar
import json
import os
import subprocess
import urllib.error
import urllib.parse
import urllib.request

BASE=os.environ.get('IKLIM_TEST_API','http://127.0.0.1:13000')
def client():return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(c,path,body=None,status=200):
 data=json.dumps(body).encode() if body is not None else None
 req=urllib.request.Request(BASE+path,data,{'Content-Type':'application/json'})
 try:
  with c.open(req,timeout=30) as res: code,raw=res.status,res.read()
 except urllib.error.HTTPError as e:code,raw=e.code,e.read()
 assert code==status,(path,code,raw)
 return json.loads(raw)
def login(name):
 c=client();call(c,'/api/v1/session',{'username':name,'password':'demo-'+name},201);return c

def factor(c,year,region,version='st-2022-2024-provisional',status=200):
 q=urllib.parse.urlencode({'year':year,'region':region,'factorVersion':version});return call(c,'/api/v1/factors?'+q,status=status)
def estimate(c,year=2024,region='peninsular',kwh='1000',version='st-2022-2024-provisional',status=201):
 return call(c,'/api/v1/estimates',{'year':year,'region':region,'kwh':kwh,'factorVersion':version},status)

def sql(statement,check=True):
 p=subprocess.run(['docker','compose','-p','iklim-sprint02-test','-f','compose.test.yaml','exec','-T','db','psql','-U','iklim','-d','iklimtrace','-At','-v','ON_ERROR_STOP=1','-c',statement],capture_output=True,text=True)
 if check:assert p.returncode==0,p.stderr
 return p

anon=client();analyst=login('analyst');reviewer=login('reviewer');officer=login('officer')
inventory_before=sql("SELECT count(*) FROM observation").stdout.strip()
pointers_before=sql("SELECT coalesce(string_agg(source_id||':'||mode||':'||snapshot_id,',' ORDER BY source_id,mode),'') FROM active_snapshot").stdout.strip()
call(anon,'/api/v1/factors?year=2024&region=sabah&factorVersion=st-2022-2024-provisional',status=401)
with open('fixtures/grid_factors.csv',newline='') as f:
 for row in csv.DictReader(f):
  found=factor(analyst,row['year'],row['region'],row['version']);assert found['kg_per_kwh']==row['kg_per_kwh'] and found['provisional']
assert sql('SELECT count(*) FROM grid_factor').stdout.strip()=='9'
call(analyst,'/api/v1/factors?year=2024&region=sabah',status=400)
factor(analyst,2025,'sabah',status=404);factor(analyst,2024,'sabah','unknown',404)
for region,kg in [('peninsular','740.000'),('sabah','539.000'),('sarawak','199.000')]:
 result=estimate(analyst,region=region);assert result['kg_co2e']==kg and result['factor_version']=='st-2022-2024-provisional' and result['boundary']=='illustrative_grid_electricity'
first=estimate(analyst,kwh='0.1');assert first['kg_co2e_exact']=='0.0740' and first['kg_co2e']=='0.074' and first['t_co2e']=='0.000'
assert estimate(analyst,kwh='0.005')['kg_co2e']=='0.004'
assert estimate(analyst,kwh='0.025')['kg_co2e']=='0.019'
assert estimate(analyst,kwh='25')['t_co2e']=='0.019'
assert estimate(analyst,kwh='1000')['t_co2e']=='0.740'
for value in ['-1','NaN','Infinity','1e2','1000000001','1000000000.000000000001','0.0000000000001',1000,'']:
 estimate(analyst,kwh=value,status=400)
estimate(analyst,year=2025,status=404);estimate(analyst,version='missing',status=404)
estimate(officer,status=403);call(anon,'/api/v1/estimates',{},401)
assert call(analyst,'/api/v1/estimates/'+first['id'])['kg_co2e_exact']=='0.0740'
assert call(reviewer,'/api/v1/estimates/'+first['id'])['id']==first['id']
call(officer,'/api/v1/estimates/'+first['id'],status=403)
sql("INSERT INTO electricity_estimate(id,actor,factor_id,kwh,input_kwh,result_kg,formula_version) SELECT '00000000-0000-4000-8000-111111111111','other-analyst',id,1,'1',kg_per_kwh,'electricity-gef-v1' FROM grid_factor WHERE year=2024 AND region='sabah'")
call(analyst,'/api/v1/estimates/00000000-0000-4000-8000-111111111111',status=403)
assert call(reviewer,'/api/v1/estimates/00000000-0000-4000-8000-111111111111')['actor']=='other-analyst'
assert sql("UPDATE grid_factor SET kg_per_kwh=9 WHERE year=2024 AND region='peninsular'",False).returncode!=0
assert sql("UPDATE electricity_estimate SET result_kg=9",False).returncode!=0
sql("INSERT INTO grid_factor SELECT '00000000-0000-4000-8000-999999999999',year,region,'test-revision',0.999,source_url,true FROM grid_factor WHERE year=2024 AND region='peninsular' AND version='st-2022-2024-provisional'")
assert estimate(analyst,version='test-revision')['kg_co2e']=='999.000'
assert call(analyst,'/api/v1/estimates/'+first['id'])['factor']=='0.740'
assert int(sql("SELECT count(*) FROM audit_event WHERE entity_type='electricity_estimate' AND actor='analyst' AND action='calculate'").stdout.strip())>=6
assert sql("SELECT count(*) FROM observation").stdout.strip()==inventory_before
assert sql("SELECT coalesce(string_agg(source_id||':'||mode||':'||snapshot_id,',' ORDER BY source_id,mode),'') FROM active_snapshot").stdout.strip()==pointers_before
print('Sprint 03 integration passed: nine factors, exact arithmetic, rounding, bounds, no fallback, permissions, immutable pinned receipts and audit')
