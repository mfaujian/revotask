"""Initial schema: users, boards, columns, cards, comments, notifications.

Serves FR-AUTH-001, FR-AUTH-002, FR-USR-001, FR-USR-002, FR-BRD-001, FR-BRD-002,
FR-BRD-004, FR-BRD-006, FR-COL-001, FR-COL-002, FR-COL-004, FR-COL-005,
FR-CRD-001, FR-CRD-002, FR-CRD-006, FR-CRD-007, FR-CRD-008, FR-CMT-001 to
FR-CMT-005, FR-NTF-001 to FR-NTF-004, FR-NTF-006, FR-ANL-003 (cards.completed_at),
FR-FE-021, NFR-SEC-001, DC-001 to DC-009 (design sections 6.1 to 6.10).

Revision ID: 0001
Revises:
Create Date: 2026-11-28
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

ORDER_CHECK = "\"order\" > 0 AND \"order\" < 'Infinity'::float8"


def upgrade():
    op.create_table(
        "users",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("email = lower(email)", name=op.f("ck_users_email_lowercase")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
        sa.UniqueConstraint("email", name=op.f("uq_users_email")),
    )

    op.create_table(
        "boards",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("owner_id", sa.UUID(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["owner_id"], ["users.id"],
            name=op.f("fk_boards_owner_id_users"), ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_boards")),
    )
    op.create_index("ix_boards_owner_id", "boards", ["owner_id"])

    op.create_table(
        "columns",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("board_id", sa.UUID(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("order", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(ORDER_CHECK, name=op.f("ck_columns_order_positive_finite")),
        sa.ForeignKeyConstraint(
            ["board_id"], ["boards.id"],
            name=op.f("fk_columns_board_id_boards"), ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_columns")),
    )
    op.create_index("ix_columns_board_id_order", "columns", ["board_id", "order"])

    op.create_table(
        "cards",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("column_id", sa.UUID(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.String(length=5000), nullable=True),
        sa.Column(
            "priority",
            sa.Enum(
                "low", "medium", "high",
                name=op.f("ck_cards_priority"),
                native_enum=False, create_constraint=True, length=10,
            ),
            nullable=False,
        ),
        sa.Column("due_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("assignee_id", sa.UUID(), nullable=True),
        sa.Column("order", sa.Float(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(ORDER_CHECK, name=op.f("ck_cards_order_positive_finite")),
        sa.ForeignKeyConstraint(
            ["assignee_id"], ["users.id"],
            name=op.f("fk_cards_assignee_id_users"), ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["column_id"], ["columns.id"],
            name=op.f("fk_cards_column_id_columns"), ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_cards")),
    )
    op.create_index(
        "ix_cards_column_id_order", "cards", ["column_id", "order"],
        postgresql_where=sa.text("deleted_at IS NULL"),
    )
    op.create_index("ix_cards_assignee_id", "cards", ["assignee_id"])

    op.create_table(
        "comments",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("card_id", sa.UUID(), nullable=False),
        sa.Column("author_id", sa.UUID(), nullable=False),
        sa.Column("content", sa.String(length=2000), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "length(btrim(content)) > 0", name=op.f("ck_comments_content_not_blank")
        ),
        sa.ForeignKeyConstraint(
            ["author_id"], ["users.id"],
            name=op.f("fk_comments_author_id_users"), ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["card_id"], ["cards.id"],
            name=op.f("fk_comments_card_id_cards"), ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_comments")),
    )
    op.create_index("ix_comments_card_id_created_at", "comments", ["card_id", "created_at"])
    op.create_index("ix_comments_author_id", "comments", ["author_id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("card_id", sa.UUID(), nullable=False),
        sa.Column(
            "type",
            sa.Enum(
                "card_assigned", "comment_added", "card_completed",
                name=op.f("ck_notifications_type"),
                native_enum=False, create_constraint=True, length=30,
            ),
            nullable=False,
        ),
        sa.Column("message", sa.String(length=255), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["card_id"], ["cards.id"],
            name=op.f("fk_notifications_card_id_cards"), ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"],
            name=op.f("fk_notifications_user_id_users"), ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_notifications")),
    )
    op.create_index(
        "ix_notifications_user_id_created_at", "notifications", ["user_id", "created_at"]
    )


def downgrade():
    # Reverse dependency order. Dropping a table drops its indexes and constraints.
    # No native enum types exist, so there is no type to drop.
    op.drop_table("notifications")
    op.drop_table("comments")
    op.drop_table("cards")
    op.drop_table("columns")
    op.drop_table("boards")
    op.drop_table("users")
