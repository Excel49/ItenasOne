from psycopg.conninfo import make_conninfo
from psycopg_pool import ConnectionPool

from .config import settings

conninfo = make_conninfo(
    host=settings.DB_HOST,
    port=settings.DB_PORT,
    dbname=settings.DB_NAME,
    user=settings.DB_USER,
    password=settings.DB_PASSWORD,
    application_name="itenas-one-complaint-ticket",
    options="-c search_path=complaint_schema,public",
)
pool = ConnectionPool(conninfo=conninfo, min_size=1, max_size=10, open=False)

