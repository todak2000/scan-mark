from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.constants import BAD_REQUEST, FORBIDDEN, NOT_FOUND


class AppError(Exception):
    def __init__(self, status_code: int, error_code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message


class NotFoundError(AppError):
    def __init__(self, message: str = "Resource not found.", error_code: str = NOT_FOUND) -> None:
        super().__init__(status_code=404, error_code=error_code, message=message)


class ConflictError(AppError):
    def __init__(self, error_code: str, message: str) -> None:
        super().__init__(status_code=409, error_code=error_code, message=message)


class ForbiddenError(AppError):
    def __init__(self, message: str = "Access forbidden.", error_code: str = FORBIDDEN) -> None:
        super().__init__(status_code=403, error_code=error_code, message=message)


class BadRequestError(AppError):
    def __init__(self, message: str = "Invalid request.", error_code: str = BAD_REQUEST) -> None:
        super().__init__(status_code=400, error_code=error_code, message=message)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error_code": exc.error_code, "message": exc.message},
        )
