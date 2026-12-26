"""One-time idempotent admin provisioning CLI script.

Reads ADMIN_EMAILS (comma-separated) and ADMIN_PASSWORD from environment variables.
Creates Firebase Auth accounts with custom claim {"role": "admin"} and writes
matching users/{uid} documents in Firestore (scanmark-db).

Usage (from backend/):
    python -m scripts.seed_admin
"""

import sys

from firebase_admin import auth

from app.config import settings
from app.constants import ROLE_ADMIN
from app.firebase_admin import get_db, init_firebase
from app.schemas.user import UserCreate
from app.services import user_service


def _display_name_from_email(email: str) -> str:
    local = email.split("@", 1)[0]
    return local.replace(".", " ").replace("_", " ").title()


def seed_admins() -> None:
    emails = settings.admin_emails_list
    password = settings.admin_password

    if not emails:
        print("Error: ADMIN_EMAILS is empty.", file=sys.stderr)
        sys.exit(1)
    if not password:
        print("Error: ADMIN_PASSWORD is not set.", file=sys.stderr)
        sys.exit(1)

    init_firebase()
    db = get_db()

    for email in emails:
        try:
            existing = auth.get_user_by_email(email)
            print(f"Skipping {email} (Firebase Auth user already exists: {existing.uid})")
            # Ensure role claim and Firestore profile exist
            if (existing.custom_claims or {}).get("role") != ROLE_ADMIN:
                auth.set_custom_user_claims(existing.uid, {"role": ROLE_ADMIN})
                print(f"  Updated custom claim role=admin for {email}")
            if user_service.get_user_by_uid(db, existing.uid) is None:
                user_service.create_user(
                    db,
                    existing.uid,
                    UserCreate(
                        full_name=_display_name_from_email(email),
                        email=email,
                        role=ROLE_ADMIN,
                    ),
                )
                print(f"  Created missing Firestore profile for {email}")
            continue
        except auth.UserNotFoundError:
            pass

        user_record = auth.create_user(
            email=email,
            password=password,
            display_name=_display_name_from_email(email),
        )
        auth.set_custom_user_claims(user_record.uid, {"role": ROLE_ADMIN})
        user_service.create_user(
            db,
            user_record.uid,
            UserCreate(
                full_name=_display_name_from_email(email),
                email=email,
                role=ROLE_ADMIN,
            ),
        )
        print(f"Provisioned admin {email} (uid={user_record.uid})")


if __name__ == "__main__":
    seed_admins()
