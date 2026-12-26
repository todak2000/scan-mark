from firebase_admin import firestore
from google.cloud.firestore import Client

from app.schemas.user import UserCreate, UserProfile


def get_user_by_uid(db: Client, uid: str) -> UserProfile | None:
    """Direct O(1) document read on users/{uid}."""
    doc = db.collection("users").document(uid).get()
    if not doc.exists:
        return None

    data = doc.to_dict() or {}
    return UserProfile(
        uid=uid,
        email=data.get("email", ""),
        full_name=data.get("full_name", ""),
        role=data["role"],
        is_active=bool(data.get("is_active", False)),
        created_at=data.get("created_at"),
    )


def create_user(db: Client, uid: str, data: UserCreate) -> UserProfile:
    """Create a user profile document at users/{uid} with server timestamp."""
    payload = {
        "uid": uid,
        "email": data.email,
        "full_name": data.full_name,
        "role": data.role,
        "is_active": True,
        "created_at": firestore.SERVER_TIMESTAMP,
    }
    db.collection("users").document(uid).set(payload)
    return UserProfile(
        uid=uid,
        email=data.email,
        full_name=data.full_name,
        role=data.role,
        is_active=True,
        created_at=None,
    )
