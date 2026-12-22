"""default public theme to HarmonyHues

Revision ID: b1c2d3e4f5a6
Revises: a0b1c2d3e4f5
Create Date: 2026-12-23 12:00:00.000000

"""
from alembic import op

# revision identifiers, used by Alembic.
revision = 'b1c2d3e4f5a6'
down_revision = 'a0b1c2d3e4f5'
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        """
        UPDATE site_settings
        SET value = jsonb_set(
            COALESCE(value, '{}'::jsonb),
            '{theme}',
            to_jsonb('harmony'::text),
            true
        )
        WHERE key = 'appearance'
          AND COALESCE(value->>'theme', '') IN ('', 'flavor')
        """
    )


def downgrade():
    op.execute(
        """
        UPDATE site_settings
        SET value = jsonb_set(value, '{theme}', to_jsonb('flavor'::text), true)
        WHERE key = 'appearance' AND value->>'theme' = 'harmony'
        """
    )
