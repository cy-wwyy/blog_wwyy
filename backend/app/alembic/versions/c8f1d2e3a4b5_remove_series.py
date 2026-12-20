"""remove series feature

Revision ID: c8f1d2e3a4b5
Revises: b7e4a2c9d1f3
Create Date: 2026-12-20 20:05:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'c8f1d2e3a4b5'
down_revision = 'b7e4a2c9d1f3'
branch_labels = None
depends_on = None


def upgrade():
    op.drop_index(op.f('ix_posts_series_id'), table_name='posts')
    op.drop_constraint('fk_posts_series_id_series', 'posts', type_='foreignkey')
    op.drop_column('posts', 'series_order')
    op.drop_column('posts', 'series_id')
    op.drop_table('series')


def downgrade():
    op.create_table(
        'series',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=False),
        sa.Column('slug', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
        sa.UniqueConstraint('slug'),
    )
    op.add_column('posts', sa.Column('series_id', sa.Uuid(), nullable=True))
    op.add_column(
        'posts',
        sa.Column('series_order', sa.Integer(), nullable=False, server_default='0'),
    )
    op.create_foreign_key(
        'fk_posts_series_id_series',
        'posts',
        'series',
        ['series_id'],
        ['id'],
        ondelete='SET NULL',
    )
    op.create_index(op.f('ix_posts_series_id'), 'posts', ['series_id'], unique=False)
