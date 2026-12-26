import firebase_admin
from firebase_admin import credentials, firestore
from google.cloud.firestore import Client

from app.config import settings

_firestore_client: Client | None = None


def init_firebase() -> None:
    """Initialise the Firebase Admin SDK singleton if not already initialised."""
    if firebase_admin._apps:
        return

    options = {"projectId": settings.firebase_project_id}
    if settings.google_application_credentials:
        cred = credentials.Certificate(settings.google_application_credentials)
        firebase_admin.initialize_app(cred, options)
    else:
        firebase_admin.initialize_app(options=options)


def get_db() -> Client:
    """Return a Firestore client configured for the scanmark-db named database."""
    global _firestore_client
    if _firestore_client is None:
        init_firebase()
        _firestore_client = firestore.client(database_id=settings.firestore_database)
    return _firestore_client
