"""add series, post views, post revisions and guestbook messages

Revision ID: 9a4c2f1d7e3b
Revises: 748183f2107b
Create Date: 2026-12-20 10:30:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = '9a4c2f1d7e3b'
down_revision = '748183f2107b'
branch_labels = None
depends_on = None


def upgrade():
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
    op.add_column(
        'posts', sa.Column('series_id', sa.Uuid(), nullable=True)
    )
    op.add_column(
        'posts',
        sa.Column(
            'series_order',
            sa.Integer(),
            nullable=False,
            server_default='0',
        ),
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

    op.create_table(
        'post_views',
        sa.Column('post_id', sa.Uuid(), nullable=False),
        sa.Column('visitor_hash', sa.CHAR(length=64), nullable=False),
        sa.Column('viewed_on', sa.Date(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['post_id'], ['posts.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('post_id', 'visitor_hash', 'viewed_on'),
    )
    op.create_index(
        'ix_post_views_viewed_on', 'post_views', ['viewed_on'], unique=False
    )

    op.create_table(
        'post_revisions',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('post_id', sa.Uuid(), nullable=False),
        sa.Column('title', sqlmodel.sql.sqltypes.AutoString(length=200), nullable=False),
        sa.Column('summary', sa.Text(), nullable=True),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['post_id'], ['posts.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        op.f('ix_post_revisions_post_id'),
        'post_revisions',
        ['post_id'],
        unique=False,
    )

    op.create_table(
        'guestbook_messages',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('parent_id', sa.Uuid(), nullable=True),
        sa.Column(
            'author_name',
            sqlmodel.sql.sqltypes.AutoString(length=50),
            nullable=False,
        ),
        sa.Column(
            'author_email',
            sqlmodel.sql.sqltypes.AutoString(length=255),
            nullable=True,
        ),
        sa.Column(
            'author_website',
            sqlmodel.sql.sqltypes.AutoString(length=500),
            nullable=True,
        ),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column(
            'status',
            sqlmodel.sql.sqltypes.AutoString(length=16),
            nullable=False,
        ),
        sa.Column('is_author', sa.Boolean(), nullable=False),
        sa.Column('visitor_hash', sa.CHAR(length=64), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name='ck_guestbook_messages_status',
        ),
        sa.ForeignKeyConstraint(
            ['parent_id'], ['guestbook_messages.id'], ondelete='SET NULL'
        ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        op.f('ix_guestbook_messages_parent_id'),
        'guestbook_messages',
        ['parent_id'],
        unique=False,
    )
    op.create_index(
        'ix_guestbook_messages_status',
        'guestbook_messages',
        ['status'],
        unique=False,
    )


def downgrade():
    op.drop_index('ix_guestbook_messages_status', table_name='guestbook_messages')
    op.drop_index(
        op.f('ix_guestbook_messages_parent_id'), table_name='guestbook_messages'
    )
    op.drop_table('guestbook_messages')
    op.drop_index(op.f('ix_post_revisions_post_id'), table_name='post_revisions')
    op.drop_table('post_revisions')
    op.drop_index('ix_post_views_viewed_on', table_name='post_views')
    op.drop_table('post_views')
    op.drop_index(op.f('ix_posts_series_id'), table_name='posts')
    op.drop_constraint('fk_posts_series_id_series', 'posts', type_='foreignkey')
    op.drop_column('posts', 'series_order')
    op.drop_column('posts', 'series_id')
    op.drop_table('series')
