"""add deleted_at to posts for soft delete

Revision ID: f2b3c4d5e6f7
Revises: f1a2b3c4d5e6
Create Date: 2026-12-23 00:05:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'f2b3c4d5e6f7'
down_revision = 'f1a2b3c4d5e6'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'posts',
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index('ix_posts_deleted_at', 'posts', ['deleted_at'], unique=False)


def downgrade():
    op.drop_index('ix_posts_deleted_at', table_name='posts')
    op.drop_column('posts', 'deleted_at')
