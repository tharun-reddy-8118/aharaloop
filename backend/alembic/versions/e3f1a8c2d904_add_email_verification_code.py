"""add email verification code columns

Revision ID: e3f1a8c2d904
Revises: c7e4a9201b11
Create Date: 2026-12-05 00:52:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e3f1a8c2d904'
down_revision: Union[str, Sequence[str], None] = 'c7e4a9201b11'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add hashed email verification code & expiry to users, and backfill existing active users."""
    op.add_column(
        'users',
        sa.Column('email_verification_code_hash', sa.String(length=255), nullable=True),
    )
    op.add_column(
        'users',
        sa.Column('email_verification_expires_at', sa.DateTime(timezone=True), nullable=True),
    )
    op.execute(
        """
        UPDATE users
        SET is_email_verified = TRUE,
            email_verified_at = COALESCE(email_verified_at, NOW())
        WHERE account_status = 'ACTIVE' AND is_email_verified = FALSE
        """
    )


def downgrade() -> None:
    """Remove email verification code columns from users table."""
    op.drop_column('users', 'email_verification_expires_at')
    op.drop_column('users', 'email_verification_code_hash')

