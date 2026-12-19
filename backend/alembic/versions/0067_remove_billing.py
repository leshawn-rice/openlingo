"""Remove Stripe, RevenueCat and freemium billing state.

Revision ID: 0067_remove_billing
Revises: 0066_marketing_email_consent
"""

import sqlalchemy as sa

from alembic import op

revision = "0067_remove_billing"
down_revision = "0066_marketing_email_consent"
branch_labels = None
depends_on = None

_USER_COLUMNS = (
    "stripe_customer_id",
    "stripe_subscription_id",
    "subscription_status",
    "subscription_ends_at",
    "cancel_at_period_end",
    "revenuecat_synced_at",
    "trial_used",
    "assessment_voice_trial_used",
    "freemium_trial_ends_at",
    "freemium_trial_used",
)


def upgrade() -> None:
    op.drop_table("billing_checkouts")
    op.drop_table("stripe_webhook_receipts")
    op.drop_table("revenuecat_webhook_receipts")
    for column in _USER_COLUMNS:
        op.drop_column("users", column)


def downgrade() -> None:
    # Restores the schema only; dropped billing data cannot be recovered.
    op.add_column("users", sa.Column("stripe_customer_id", sa.String(255), nullable=True))
    op.add_column("users", sa.Column("stripe_subscription_id", sa.String(255), nullable=True))
    op.add_column(
        "users",
        sa.Column("subscription_status", sa.String(20), nullable=False, server_default="none"),
    )
    op.add_column("users", sa.Column("subscription_ends_at", sa.DateTime(), nullable=True))
    op.add_column(
        "users",
        sa.Column("cancel_at_period_end", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("users", sa.Column("revenuecat_synced_at", sa.DateTime(), nullable=True))
    op.add_column(
        "users",
        sa.Column("trial_used", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "users",
        sa.Column(
            "assessment_voice_trial_used", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
    )
    op.add_column("users", sa.Column("freemium_trial_ends_at", sa.DateTime(), nullable=True))
    op.add_column(
        "users",
        sa.Column("freemium_trial_used", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_table(
        "revenuecat_webhook_receipts",
        sa.Column("event_id", sa.String(255), primary_key=True),
        sa.Column("processed_at", sa.DateTime(), nullable=False),
    )
    op.create_table(
        "stripe_webhook_receipts",
        sa.Column("event_id", sa.String(255), primary_key=True),
        sa.Column("processed_at", sa.DateTime(), nullable=False),
    )
    op.create_table(
        "billing_checkouts",
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
        ),
        sa.Column("idempotency_key", sa.String(36), nullable=False),
        sa.Column("parameters", sa.JSON(), nullable=False),
        sa.Column("customer_parameters", sa.JSON(), nullable=True),
        sa.Column("session_id", sa.String(255), nullable=True),
    )
