"""add user capabilities column

Revision ID: c7e4a9201b11
Revises: b568f6ba4de9
Create Date: 2026-12-04 22:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c7e4a9201b11'
down_revision: Union[str, Sequence[str], None] = 'b568f6ba4de9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add multi-capability JSON column to users table."""
    op.add_column('users', sa.Column('capabilities', sa.JSON(), nullable=True))


def downgrade() -> None:
    """Remove multi-capability JSON column from users table."""
    op.drop_column('users', 'capabilities')

