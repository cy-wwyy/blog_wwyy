"""add albums and album photos

Revision ID: b7e4a2c9d1f3
Revises: 9a4c2f1d7e3b
Create Date: 2026-12-20 19:10:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'b7e4a2c9d1f3'
down_revision = '9a4c2f1d7e3b'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'albums',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('title', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=False),
        sa.Column('slug', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('cover_media_id', sa.Uuid(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['cover_media_id'], ['media.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('title'),
        sa.UniqueConstraint('slug'),
    )
    op.create_index(
        op.f('ix_albums_cover_media_id'), 'albums', ['cover_media_id'], unique=False
    )

    op.create_table(
        'album_photos',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('album_id', sa.Uuid(), nullable=False),
        sa.Column('media_id', sa.Uuid(), nullable=False),
        sa.Column('caption', sqlmodel.sql.sqltypes.AutoString(length=200), nullable=True),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['album_id'], ['albums.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['media_id'], ['media.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('album_id', 'media_id', name='uq_album_photos_album_media'),
    )
    op.create_index(
        op.f('ix_album_photos_album_id'), 'album_photos', ['album_id'], unique=False
    )
    op.create_index(
        op.f('ix_album_photos_media_id'), 'album_photos', ['media_id'], unique=False
    )


def downgrade():
    op.drop_index(op.f('ix_album_photos_media_id'), table_name='album_photos')
    op.drop_index(op.f('ix_album_photos_album_id'), table_name='album_photos')
    op.drop_table('album_photos')
    op.drop_index(op.f('ix_albums_cover_media_id'), table_name='albums')
    op.drop_table('albums')
