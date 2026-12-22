"""add backup snapshots table

Revision ID: f6f7a8b9c0d1
Revises: f5e6f7a8b9c0
Create Date: 2026-12-23 01:20:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'f6f7a8b9c0d1'
down_revision = 'f5e6f7a8b9c0'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'backup_snapshots',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('filename', sqlmodel.sql.sqltypes.AutoString(length=255), nullable=False),
        sa.Column('size_bytes', sa.BigInteger(), nullable=False),
        sa.Column('trigger', sqlmodel.sql.sqltypes.AutoString(length=16), nullable=False),
        sa.Column('content', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_backup_snapshots_created_at',
        'backup_snapshots',
        ['created_at'],
        unique=False,
    )


def downgrade():
    op.drop_index('ix_backup_snapshots_created_at', table_name='backup_snapshots')
    op.drop_table('backup_snapshots')
