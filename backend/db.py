import os
import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = "postgresql://postgres.rrioclevglqhsrgmgdow:muffinsitoelpro@aws-0-us-west-2.pooler.supabase.com:6543/postgres"


def get_connection():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)