import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import settings

_ph = PasswordHasher()


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _ph.verify(password_hash, password)
    except VerifyMismatchError:
        return False
    except Exception:  # noqa: BLE001
        return False


def _create_token(subject: str, token_type: str, expires_delta: timedelta) -> tuple[str, str]:
    now = datetime.now(UTC)
    jti = str(uuid.uuid4())
    payload = {
        "sub": subject,
        "type": token_type,
        "jti": jti,
        "iat": now,
        "exp": now + expires_delta,
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm="HS256")
    return token, jti


def create_access_token(user_id: int) -> str:
    token, _ = _create_token(
        str(user_id),
        "access",
        timedelta(minutes=settings.jwt_access_expire_minutes),
    )
    return token


def create_refresh_token(user_id: int) -> tuple[str, str, datetime]:
    expires_at = datetime.now(UTC) + timedelta(days=settings.jwt_refresh_expire_days)
    token, jti = _create_token(str(user_id), "refresh", expires_at - datetime.now(UTC))
    return token, jti, expires_at


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
