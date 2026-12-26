from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.exceptions import register_exception_handlers
from app.routers import attendance, auth, barcodes, courses, enrolments, health, lecturers, reports, sessions, students


def create_app() -> FastAPI:
    app = FastAPI(
        title="ScanMark API",
        description="Web-Based Student Attendance Monitoring System Using Code 128 Barcode Technology",
        version="1.0.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    # Feature routers are added incrementally per phase.
    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(students.router)
    app.include_router(lecturers.router)
    app.include_router(barcodes.router)
    app.include_router(courses.router)
    app.include_router(enrolments.router)
    app.include_router(enrolments.student_enrolments_router)
    app.include_router(sessions.router)
    app.include_router(attendance.router)
    app.include_router(reports.router)

    return app


app = create_app()
