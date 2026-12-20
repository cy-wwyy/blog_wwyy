"""add journeys and footprints

Revision ID: d4e7a1c9b2f6
Revises: c8f1d2e3a4b5
Create Date: 2026-12-20 22:30:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'd4e7a1c9b2f6'
down_revision = 'c8f1d2e3a4b5'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'journeys',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('title', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=False),
        sa.Column('slug', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('started_on', sa.Date(), nullable=True),
        sa.Column('ended_on', sa.Date(), nullable=True),
        sa.Column('cover_media_id', sa.Uuid(), nullable=True),
        sa.Column('is_public', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['cover_media_id'], ['media.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('slug'),
    )
    op.create_index(
        op.f('ix_journeys_cover_media_id'), 'journeys', ['cover_media_id'], unique=False
    )
    op.create_index(
        op.f('ix_journeys_is_public'), 'journeys', ['is_public'], unique=False
    )

    op.create_table(
        'footprints',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('journey_id', sa.Uuid(), nullable=True),
        sa.Column('title', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=False),
        sa.Column('lat', sa.Float(), nullable=False),
        sa.Column('lng', sa.Float(), nullable=False),
        sa.Column('visited_on', sa.Date(), nullable=False),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['journey_id'], ['journeys.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        op.f('ix_footprints_journey_id'), 'footprints', ['journey_id'], unique=False
    )
    op.create_index(
        'ix_footprints_journey_order', 'footprints', ['journey_id', 'sort_order'], unique=False
    )

    op.create_table(
        'footprint_photos',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('footprint_id', sa.Uuid(), nullable=False),
        sa.Column('media_id', sa.Uuid(), nullable=False),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['footprint_id'], ['footprints.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['media_id'], ['media.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'footprint_id', 'media_id', name='uq_footprint_photos_footprint_media'
        ),
    )
    op.create_index(
        op.f('ix_footprint_photos_footprint_id'),
        'footprint_photos',
        ['footprint_id'],
        unique=False,
    )
    op.create_index(
        op.f('ix_footprint_photos_media_id'),
        'footprint_photos',
        ['media_id'],
        unique=False,
    )


def downgrade():
    op.drop_index(op.f('ix_footprint_photos_media_id'), table_name='footprint_photos')
    op.drop_index(op.f('ix_footprint_photos_footprint_id'), table_name='footprint_photos')
    op.drop_table('footprint_photos')
    op.drop_index('ix_footprints_journey_order', table_name='footprints')
    op.drop_index(op.f('ix_footprints_journey_id'), table_name='footprints')
    op.drop_table('footprints')
    op.drop_index(op.f('ix_journeys_is_public'), table_name='journeys')
    op.drop_index(op.f('ix_journeys_cover_media_id'), table_name='journeys')
    op.drop_table('journeys')
