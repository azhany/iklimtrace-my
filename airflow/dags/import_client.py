"""Call the existing local import API; no duplicate ingestion or fallback logic."""
import hashlib
import http.cookiejar
import json
import socket
import urllib.error
import urllib.request

class PermanentImportError(Exception):
    """Invalid configuration, authorization, API failure or blocked snapshot."""

class TransientImportError(Exception):
    """A transport failure communicating with the backend may be retried."""

def import_inventory(base_url, username, password, mode, airflow_run_id, opener=None):
    if mode not in ('published', 'synthetic'):
        raise PermanentImportError('Explicit mode published or synthetic is required')
    if not base_url or not username or not password or not airflow_run_id:
        raise PermanentImportError('Missing API configuration or Airflow run ID')
    correlation = 'airflow:' + hashlib.sha256(airflow_run_id.encode()).hexdigest()[:48]
    session = opener or urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def post(path, body):
        req = urllib.request.Request(base_url.rstrip('/') + path, json.dumps(body).encode(), {'Content-Type':'application/json'}, method='POST')
        try:
            with session.open(req, timeout=60) as response:
                return json.load(response)
        except urllib.error.HTTPError as exc:
            # The API currently uses 503 for both transient downloads and deterministic failures.
            # Do not guess and retry a deterministic failure; an operator may rerun deliberately.
            raise PermanentImportError(f'Import API returned HTTP {exc.code}') from exc
        except (urllib.error.URLError, TimeoutError, socket.timeout, ConnectionError) as exc:
            raise TransientImportError('Backend transport unavailable') from exc
        except (ValueError, UnicodeError) as exc:
            raise PermanentImportError('Import API returned invalid JSON') from exc
    post('/api/v1/session', {'username':username, 'password':password})
    result = post('/api/v1/imports', {'sourceId':'dosm_ghg','mode':mode,'correlationId':correlation})
    if not isinstance(result,dict) or not all(result.get(k) for k in ('runId','snapshotId','state')):
        raise PermanentImportError('Import response lacks run, snapshot or state')
    if result['state'] not in ('READY_FOR_REVIEW','IN_REVIEW','PUBLISHED'):
        raise PermanentImportError(f"Snapshot is not eligible for review: {result['state']} (run {result['runId']}, snapshot {result['snapshotId']})")
    return {k:result.get(k) for k in ('runId','snapshotId','state','sha256','rowsReceived','validRows','reused')} | {'correlationId':correlation,'mode':mode}
