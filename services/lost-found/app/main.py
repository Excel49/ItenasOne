import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException

from .database import pool
from .errors import register_error_handlers
from .routes import router

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s %(message)s')
logger = logging.getLogger('itenas_one.lost_found')


@asynccontextmanager
async def lifespan(_app: FastAPI):
    pool.open(wait=True)
    logger.info('Lost & Found Service database pool ready')
    yield
    pool.close()


app = FastAPI(
    title='ITENAS ONE Lost & Found Service',
    version='1.0.0',
    description='Public item search and tracking. Report creation and claims are pending unresolved access/matching decisions.',
    lifespan=lifespan,
)
register_error_handlers(app)
app.include_router(router)


@app.get('/health/live', tags=['Health'])
def live():
    return {'status': 'ok', 'service': 'lost-found'}


@app.get('/health/ready', tags=['Health'])
def ready():
    try:
        with pool.connection() as connection:
            connection.execute('SELECT 1')
        return {'status': 'ok', 'service': 'lost-found', 'database': 'ok'}
    except Exception as exc:
        logger.exception('Lost & Found database readiness check failed')
        raise HTTPException(status_code=503, detail='Database is not ready') from exc
