import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg import errors as pg_errors
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("itenas_one.lost_found.errors")


def response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, exc: RequestValidationError):
        details = "; ".join(f"{'.'.join(str(x) for x in e['loc'])}: {e['msg']}" for e in exc.errors())
        return response(400, "VALIDATION_ERROR", details)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_request: Request, exc: StarletteHTTPException):
        codes = {401: "UNAUTHORIZED", 403: "FORBIDDEN", 404: "NOT_FOUND", 409: "CONFLICT", 429: "RATE_LIMITED"}
        return response(exc.status_code, codes.get(exc.status_code, "REQUEST_ERROR"), str(exc.detail))

    @app.exception_handler(pg_errors.UniqueViolation)
    async def unique_error(_request: Request, _exc: Exception):
        return response(409, "CONFLICT", "A record with the same unique value already exists")

    @app.exception_handler(Exception)
    async def unhandled_error(_request: Request, exc: Exception):
        logger.exception("Unhandled request error", exc_info=exc)
        return response(500, "INTERNAL_ERROR", "Internal server error")
