from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.db.models import User


def seed_admin(db: Session) -> None:
    existing = db.scalar(select(User).where(User.username == settings.admin_username))
    if existing:
        return
    admin = User(
        username=settings.admin_username,
        password_hash=hash_password(settings.admin_password),
        role="admin",
        namespaces=["*"],
    )
    db.add(admin)
    db.commit()
