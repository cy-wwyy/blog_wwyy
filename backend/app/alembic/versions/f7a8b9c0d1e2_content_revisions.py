"""add content revisions table

Revision ID: f7a8b9c0d1e2
Revises: f6f7a8b9c0d1
Create Date: 2026-12-23 01:40:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'f7a8b9c0d1e2'
down_revision = 'f6f7a8b9c0d1'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'content_revisions',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column(
            'entity_type',
            sqlmodel.sql.sqltypes.AutoString(length=32),
            nullable=False,
        ),
        sa.Column('entity_id', sa.Uuid(), nullable=False),
        sa.Column('snapshot', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_content_revisions_entity',
        'content_revisions',
        ['entity_type', 'entity_id', 'created_at'],
        unique=False,
    )


def downgrade():
    op.drop_index('ix_content_revisions_entity', table_name='content_revisions')
    op.drop_table('content_revisions')
