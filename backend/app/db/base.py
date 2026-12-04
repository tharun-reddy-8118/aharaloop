from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


# Import models so Alembic can detect their tables.
# from app.models import User, FoodListing  # noqa: E402, F401