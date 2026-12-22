#!/usr/bin/env python3
"""Opt-in live smoke, read-only; fails rather than using a fixture."""
import datetime
import hashlib
import sys
import urllib.request
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from reference.climate import validate_inventory
URL='https://storage.data.gov.my/environment/ghg_emissions.csv'
with urllib.request.urlopen(URL,timeout=30) as response:
    raw=response.read(10*1024*1024+1)
    metadata={'last_modified':response.headers.get('Last-Modified'),'etag':response.headers.get('ETag')}
result=validate_inventory(raw,'published')
print({'retrieved_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':URL,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'rows':result['rows_received'],'valid_rows':result['valid_rows'],'errors':result['errors'],'state':result['state'],'metadata':metadata})
if result['errors']:sys.exit(1)
