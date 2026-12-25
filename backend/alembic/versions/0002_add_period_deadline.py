"""シフト期間に提出の締切日を追加

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-25
"""
from alembic import op
import sqlalchemy as sa


revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("shift_periods", sa.Column("deadline", sa.Date(), nullable=True))


def downgrade():
    op.drop_column("shift_periods", "deadline")
