"""add SEO override fields and redirects table

Revision ID: f8b9c0d1e2f3
Revises: f7a8b9c0d1e2
Create Date: 2026-12-23 02:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'f8b9c0d1e2f3'
down_revision = 'f7a8b9c0d1e2'
branch_labels = None
depends_on = None


def upgrade():
    for table in ('posts', 'pages'):
        op.add_column(
            table,
            sa.Column(
                'seo_title',
                sqlmodel.sql.sqltypes.AutoString(length=200),
                nullable=True,
            ),
        )
        op.add_column(table, sa.Column('seo_description', sa.Text(), nullable=True))
        op.add_column(
            table,
            sa.Column(
                'canonical_url',
                sqlmodel.sql.sqltypes.AutoString(length=500),
                nullable=True,
            ),
        )
        op.add_column(
            table,
            sa.Column(
                'noindex',
                sa.Boolean(),
                nullable=False,
                server_default=sa.text('false'),
            ),
        )
    op.create_table(
        'redirects',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column(
            'source_path',
            sqlmodel.sql.sqltypes.AutoString(length=500),
            nullable=False,
        ),
        sa.Column(
            'target_url',
            sqlmodel.sql.sqltypes.AutoString(length=500),
            nullable=False,
        ),
        sa.Column('status_code', sa.Integer(), nullable=False, server_default='301'),
        sa.Column('hits', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('source_path'),
    )


def downgrade():
    op.drop_table('redirects')
    for table in ('posts', 'pages'):
        op.drop_column(table, 'noindex')
        op.drop_column(table, 'canonical_url')
        op.drop_column(table, 'seo_description')
        op.drop_column(table, 'seo_title')
