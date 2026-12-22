"""Manually run the existing import service with an explicitly selected mode."""
from datetime import datetime, timedelta, timezone
import logging
import os
from airflow import DAG
from airflow.exceptions import AirflowFailException
from airflow.operators.python import PythonOperator
from import_client import PermanentImportError, import_inventory


def import_snapshot(**context):
    dag_run = context['dag_run']
    mode = (dag_run.conf or {}).get('mode')
    try:
        result = import_inventory(os.environ.get('IKLIM_API_URL','http://backend:3000'),
                                  os.environ.get('IKLIM_DEMO_USER','officer'),
                                  os.environ.get('IKLIM_DEMO_PASSWORD',''), mode, dag_run.run_id)
    except PermanentImportError as exc:
        raise AirflowFailException(str(exc)) from exc
    logging.info('Airflow run %s; import result %s', dag_run.run_id, result)
    return result

with DAG(dag_id='iklim_inventory_import', start_date=datetime(2026,1,1,tzinfo=timezone.utc),
         schedule=None, catchup=False, max_active_runs=1, tags=['iklimtrace','manual']) as dag:
    PythonOperator(task_id='import_and_validate', python_callable=import_snapshot,
                   retries=2, retry_delay=timedelta(seconds=15), execution_timeout=timedelta(minutes=4))
