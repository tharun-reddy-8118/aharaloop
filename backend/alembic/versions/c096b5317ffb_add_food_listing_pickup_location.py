
"""add food listing pickup location

Revision ID: c096b5317ffb
Revises: db982fc5c79f
Create Date: 2026-11-23 17:07:00.461093
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from geoalchemy2 import Geometry


revision: str = "c096b5317ffb"
down_revision: Union[str, Sequence[str], None] = "db982fc5c79f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add pickup address
    op.add_column(
        "food_listings",
        sa.Column(
            "pickup_address",
            sa.String(length=500),
            nullable=False,
        ),
    )

    # Add PostGIS pickup coordinates
    op.add_column(
        "food_listings",
        sa.Column(
            "pickup_location",
            Geometry(
                geometry_type="POINT",
                srid=4326,
                dimension=2,
            ),
            nullable=False,
        ),
    )

    # Create spatial GiST index only if it does not already exist
    op.execute("""
        CREATE INDEX IF NOT EXISTS idx_food_listings_pickup_location
        ON public.food_listings
        USING GIST (pickup_location);
    """)


def downgrade() -> None:
    # Remove spatial index
    op.execute("""
        DROP INDEX IF EXISTS public.idx_food_listings_pickup_location;
    """)

    # Remove new columns
    op.drop_column("food_listings", "pickup_location")
    op.drop_column("food_listings", "pickup_address")
