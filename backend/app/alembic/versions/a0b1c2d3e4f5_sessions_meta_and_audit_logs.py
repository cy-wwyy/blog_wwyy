"""add session metadata and audit logs table

Revision ID: a0b1c2d3e4f5
Revises: f9c0d1e2f3a4
Create Date: 2026-12-23 02:40:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'a0b1c2d3e4f5'
down_revision = 'f9c0d1e2f3a4'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'sessions',
        sa.Column(
            'user_agent',
            sqlmodel.sql.sqltypes.AutoString(length=500),
            nullable=True,
        ),
    )
    op.add_column(
        'sessions',
        sa.Column(
            'ip',
            sqlmodel.sql.sqltypes.AutoString(length=100),
            nullable=True,
        ),
    )
    op.create_table(
        'audit_logs',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=True),
        sa.Column(
            'username',
            sqlmodel.sql.sqltypes.AutoString(length=100),
            nullable=True,
        ),
        sa.Column('method', sqlmodel.sql.sqltypes.AutoString(length=10), nullable=False),
        sa.Column('path', sqlmodel.sql.sqltypes.AutoString(length=500), nullable=False),
        sa.Column(
            'query',
            sqlmodel.sql.sqltypes.AutoString(length=500),
            nullable=True,
        ),
        sa.Column('status_code', sa.Integer(), nullable=False),
        sa.Column('ip', sqlmodel.sql.sqltypes.AutoString(length=100), nullable=True),
        sa.Column(
            'user_agent',
            sqlmodel.sql.sqltypes.AutoString(length=500),
            nullable=True,
        ),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_audit_logs_created_at', 'audit_logs', ['created_at'], unique=False
    )


def downgrade():
    op.drop_index('ix_audit_logs_created_at', table_name='audit_logs')
    op.drop_table('audit_logs')
    op.drop_column('sessions', 'ip')
    op.drop_column('sessions', 'user_agent')
