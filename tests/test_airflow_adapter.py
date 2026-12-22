import io
import json
import sys
import unittest
import urllib.error
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'airflow'/'dags'))
from import_client import import_inventory, PermanentImportError, TransientImportError

class Response(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self, *_): self.close()

class Opener:
    def __init__(self, result): self.requests=[]; self.result=result
    def open(self, request, timeout):
        self.requests.append((request,timeout))
        if isinstance(self.result,Exception): raise self.result
        payload = {'actor':'officer'} if request.full_url.endswith('/session') else self.result
        return Response(json.dumps(payload).encode())

class AirflowAdapterTests(unittest.TestCase):
    def test_explicit_mode_correlation_and_mapping(self):
        op=Opener({'runId':'run','snapshotId':'snap','state':'READY_FOR_REVIEW','sha256':'a','rowsReceived':17,'validRows':17,'reused':False})
        output=import_inventory('http://backend:3000','officer','demo-officer','synthetic','manual__one',op)
        body=json.loads(op.requests[1][0].data)
        self.assertEqual(body['mode'],'synthetic');self.assertEqual(body['correlationId'],output['correlationId'])
        self.assertTrue(output['correlationId'].startswith('airflow:'));self.assertNotIn('password',output)
        self.assertEqual(output['snapshotId'],'snap')
    def test_invalid_or_blocked_never_retried_as_transport(self):
        with self.assertRaises(PermanentImportError):import_inventory('http://backend','officer','pw',None,'run',Opener({}))
        op=Opener({'runId':'r','snapshotId':'s','state':'BLOCKED'})
        with self.assertRaises(PermanentImportError):import_inventory('http://backend','officer','pw','published','run',op)
        self.assertEqual(json.loads(op.requests[-1][0].data)['mode'],'published')
    def test_http_failure_permanent_and_connection_failure_transient(self):
        with self.assertRaises(PermanentImportError):import_inventory('http://x','officer','pw','published','run',Opener(urllib.error.HTTPError('http://x',503,'unavailable',{},None)))
        with self.assertRaises(TransientImportError):import_inventory('http://x','officer','pw','published','run',Opener(urllib.error.URLError('offline')))
    def test_invalid_response_is_permanent(self):
        with self.assertRaises(PermanentImportError):import_inventory('http://x','officer','pw','synthetic','run',Opener({'state':'READY_FOR_REVIEW'}))

if __name__=='__main__':unittest.main()
