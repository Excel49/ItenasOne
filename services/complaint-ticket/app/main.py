import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .database import pool
from .errors import register_error_handlers
from .routes import router

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s %(message)s')
logger = logging.getLogger('itenas_one.complaint_ticket')


@asynccontextmanager
async def lifespan(_app: FastAPI):
    pool.open(wait=True)
    logger.info('Complaint & Ticket Service database pool ready')
    yield
    pool.close()


app = FastAPI(
    title='ITENAS ONE Complaint & Ticket Service',
    version='1.0.0',
    description='Complaint categories, authenticated ticket creation, owner history, and privacy-safe public tracking.',
    lifespan=lifespan,
)
register_error_handlers(app)
app.include_router(router)


@app.get('/health/live', tags=['Health'])
def live():
    return {'status': 'ok', 'service': 'complaint-ticket'}


@app.get('/health/ready', tags=['Health'])
def ready():
    try:
        with pool.connection() as connection:
            connection.execute('SELECT 1 FROM complaint_schema.categories LIMIT 1')
        return {'status': 'ok', 'service': 'complaint-ticket', 'database': 'ok'}
    except Exception as exc:
        logger.exception('Complaint database readiness check failed')
        from fastapi import HTTPException
        raise HTTPException(status_code=503, detail='Database is not ready') from exc
