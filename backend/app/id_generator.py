import uuid


def generate_id(prefix: str) -> str:
    """Generate a prefixed document ID using the first 12 hex characters of a UUID4."""
    return f"{prefix}{uuid.uuid4().hex[:12]}"
