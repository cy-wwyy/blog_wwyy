"""add trigram full-text search indexes

Revision ID: f1a2b3c4d5e6
Revises: e7b3d1f4a2c8
Create Date: 2026-12-22 23:45:00.000000

"""
from alembic import op


# revision identifiers, used by Alembic.
revision = 'f1a2b3c4d5e6'
down_revision = 'e7b3d1f4a2c8'
branch_labels = None
depends_on = None


def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.create_index(
        'ix_posts_title_trgm',
        'posts',
        ['title'],
        unique=False,
        postgresql_using='gin',
        postgresql_ops={'title': 'gin_trgm_ops'},
    )
    op.create_index(
        'ix_posts_summary_trgm',
        'posts',
        ['summary'],
        unique=False,
        postgresql_using='gin',
        postgresql_ops={'summary': 'gin_trgm_ops'},
    )
    op.create_index(
        'ix_posts_content_trgm',
        'posts',
        ['content'],
        unique=False,
        postgresql_using='gin',
        postgresql_ops={'content': 'gin_trgm_ops'},
    )


def downgrade():
    op.drop_index('ix_posts_content_trgm', table_name='posts')
    op.drop_index('ix_posts_summary_trgm', table_name='posts')
    op.drop_index('ix_posts_title_trgm', table_name='posts')
