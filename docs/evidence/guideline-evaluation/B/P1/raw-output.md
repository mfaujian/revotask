That's fine, it's a harmless scratch file outside the workspace, not touching the project. Now here is the complete implementation.



  **backend/app/blueprints/cards/schema.py**



  """Marshmallow schemas for the cards blueprint.



  schema.py validates request payloads and serializes responses only.

  It performs no queries, no ownership checks and no business rules

  (BE-004). Everything here concerns the position-change endpoint,

  PATCH /api/cards/\<card_id>/position (R15).

  """

  from \_\_future\_\_ import annotations



  from marshmallow import EXCLUDE, RAISE, Schema, ValidationError, fields, validates





  class CardPositionSchema(Schema):

      """Request body for PATCH /api/cards/\<card_id>/position.



      Body: { "column_id": "\<uuid>", "order": \<number> }



      The client-supplied \`\`order\`\` is only a proposal that selects a slot

      among the target column's active cards (OQ-6). The server in

      cards/service.py always recomputes the value that is actually

      stored; it never trusts this number blindly (DB-015).

      """



      class Meta:

          # Reject unknown fields outright (BE-026, NFR-DI-002). A client

          # must never be able to slip in deleted_at, completed_at or a

          # server-controlled field through this endpoint.

          unknown = RAISE



      column_id = fields.UUID(required=True, error_messages={

          "invalid": "Invalid column id",

          "required": "column_id is required",

          "null": "column_id is required",

      })



      # strict=True rejects booleans and numeric strings. allow_nan=False

      # rejects NaN and (by validator below) infinity. DB-015 / FR-CRD-005.

      order = fields.Float(

          required=True,

          strict=True,

          allow_nan=False,

          error_messages={

              "invalid": "order must be a finite number",

              "required": "order is required",

              "null": "order is required",

          },

      )



      @validates("order")

      def \_validate_order(self, value: float, \*\*kwargs) -> None:

          # marshmallow's allow_nan=False already rejects NaN; guard

          # infinity and non-positive values explicitly (DB-015).

          if value in (float("inf"), float("-inf")):

              raise ValidationError("order must be finite")

          if value <= 0:

              raise ValidationError("order must be greater than 0")





  class CardSchema(Schema):

      """Response shape for a single Card (Section 7.2).



      Fields: id, column_id, title, description, priority, due_date,

      assignee_id, order, completed_at, created_at, updated_at.

      deleted_at is never serialized (DB-019).

      """



      class Meta:

          unknown = EXCLUDE



      id = fields.UUID(dump_only=True)

      column_id = fields.UUID(dump_only=True)

      title = fields.String(dump_only=True)

      description = fields.String(dump_only=True, allow_none=True)

      priority = fields.String(dump_only=True)

      due_date = fields.DateTime(dump_only=True, allow_none=True, format="iso")

      assignee_id = fields.UUID(dump_only=True, allow_none=True)

      order = fields.Float(dump_only=True)

      completed_at = fields.DateTime(dump_only=True, allow_none=True, format="iso")

      created_at = fields.DateTime(dump_only=True, format="iso")

      updated_at = fields.DateTime(dump_only=True, format="iso")





  card_position_schema = CardPositionSchema()

  card_schema = CardSchema()



  **backend/app/blueprints/cards/service.py**



  """cards/service.py — business logic, queries, transactions and

  authorization for the cards blueprint. This excerpt implements

  PATCH /api/cards/\<card_id>/position (R15, OA-3, OA-4, OA-5).



  Only the pieces needed for the position endpoint are shown. The rest

  of the blueprint (create_card, update_card, delete_card, the

  active-card helpers used elsewhere, etc.) follows the same pattern

  and is assumed to already exist in this module, as described in

  specs/design.md Section 5.3 and 5.8.

  """

  from \_\_future\_\_ import annotations



  import uuid

  from datetime import datetime

  from typing import Optional



  from sqlalchemy import select

  from sqlalchemy.exc import OperationalError



  from app.extensions import db

  from app.clock import utc_now

  from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationFailure

  from app.models.card import Card

  from app.models.column import Column as BoardColumn  # avoid shadowing sqlalchemy.Column (DB-021/6.1)

  from app.blueprints.boards import service as boards_service

  from app.blueprints.notifications import service as notifications_service



  # --- Ordering constants (DB-013, DB-014, DB-016; OA-4 Section 4.5) -------

  # Defined once, here, and nowhere else in the codebase.

  CARD_ORDER_SPACING = 1024.0

  CARD_ORDER_MIN_GAP = 1e-6





  # --- Active-card helpers (DB-020, DB-021, Section 5.8) -------------------



  def active_card_clause():

      """The expression that marks a card as active (deleted_at IS NULL)."""

      return Card.deleted_at.is\_(None)





  def active_cards_select():

      """A select(Card) already filtered to active cards.



      Every card read in the application goes through this helper or

      active_card_clause(), with the single documented exception of the

      OA-6 purge function (DB-020).

      """

      return select(Card).where(active_card_clause())





  # --- Done-column detection (OA-3) -----------------------------------------



  def \_is_done_column(column: BoardColumn) -> bool:

      """A column is the Done column when its name, trimmed and

      case-folded, equals "done" (Section 1.4, OA-3)."""

      return column.name.strip().casefold() == "done"





  # --- Internal: compute the stored order for a move (DB-013 to DB-016) ----



  def \_compute_order_for_slot(

      siblings_in_order: list[Card],

      proposed_order: float,

  ) -> tuple[float, bool]\:

      """Given the target column's active siblings (excluding the moved

      card, ordered ascending by order) and the client's proposed value,

      return (stored_value, needs_reindex).



      Implements OA-4 / Section 4.5 steps 5 to 7.

      """

      if not siblings_in_order:

          return CARD_ORDER_SPACING, False



      # The slot is the count of siblings whose order is strictly less

      # than the proposed value.

      slot = 0

      for sibling in siblings_in_order:

          if sibling.order < proposed_order:

              slot += 1

          else:

              break



      lower: Optional[Card] = siblings_in_order[slot - 1] if slot > 0 else None

      upper: Optional[Card] = (

          siblings_in_order[slot] if slot < len(siblings_in_order) else None

      )



      if lower is None and upper is None:

          # Unreachable given the "not siblings_in_order" guard above,

          # kept for clarity/defensiveness.

          return CARD_ORDER_SPACING, False

      if lower is None:

          candidate = upper.order / 2

      elif upper is None:

          candidate = lower.order + CARD_ORDER_SPACING

      else:

          candidate = (lower.order + upper.order) / 2



      needs_reindex = False

      if lower is not None and (candidate <= lower.order or candidate - lower.order < CARD_ORDER_MIN_GAP):

          needs_reindex = True

      if upper is not None and (candidate >= upper.order or upper.order - candidate < CARD_ORDER_MIN_GAP):

          needs_reindex = True

      if lower is not None and upper is not None and (upper.order - lower.order) < CARD_ORDER_MIN_GAP:

          needs_reindex = True

      if candidate < CARD_ORDER_MIN_GAP:

          needs_reindex = True

      # A tie with any sibling's own order value is also a collision.

      if any(abs(sibling.order - proposed_order) < CARD_ORDER_MIN_GAP for sibling in siblings_in_order):

          needs_reindex = True



      return candidate, needs_reindex





  def \_reindexed_orders(siblings_in_order: list[Card], moved_card: Card, slot: int) -> dict[uuid.UUID, float]\:

      """Build the full, evenly spaced order assignment for a column

      after inserting the moved card at \`slot\` among its siblings

      (DB-016). Returns {card_id: new_order}, including the moved card.

      """

      ordered_ids: list[uuid.UUID] = [s.id for s in siblings_in_order]

      ordered_ids.insert(slot, moved_card.id)

      return {

          card_id: CARD_ORDER_SPACING \* (position + 1)

          for position, card_id in enumerate(ordered_ids)

      }





  def \_recompute_slot(siblings_in_order: list[Card], proposed_order: float) -> int:

      slot = 0

      for sibling in siblings_in_order:

          if sibling.order < proposed_order:

              slot += 1

          else:

              break

      return slot





  # --- The endpoint's service function --------------------------------------



  def move_card(user_id: uuid.UUID, card_id: uuid.UUID, data: dict) -> Card:

      """Move a card to a new column and/or position, as one atomic

      operation that also keeps Card.completed_at consistent with the

      Done state and raises the mandated completion notifications

      (R15, OA-3, OA-4, OA-5).



      Args:

          user_id: the acting user, taken from the verified JWT (BE-022).

          card_id: the card to move.

          data: validated CardPositionSchema output,

                {"column_id": uuid.UUID, "order": float}.



      Returns:

          The updated, committed Card.



      Raises:

          NotFoundError: unknown or soft-deleted card, unknown column,

              or a resource that disappeared between the unlocked read

              and the lock.

          ForbiddenError: the user has no access to the card's board, or

              is a member trying to move a card they may not move

              (BE-023: a member may move only an unassigned card or a

              card assigned to themselves).

          ValidationFailure: the target column belongs to a different

              board (cross-board moves are a bad request, not a 403).

          ConflictError: the card or column changed between the

              unlocked read and the lock (stale move), or the database

              reports a deadlock/serialization failure.

      """

      target_column_id: uuid.UUID = data["column_id"]

      proposed_order: float = data["order"]



      try:

          # --- Step 2: unlocked read, resolve board, authorize --------

          card = db.session.execute(

              active_cards_select().where(Card.id == card_id)

          ).scalar_one_or_none()

          if card is None:

              raise NotFoundError("Card not found")



          source_column = db.session.get(BoardColumn, card.column_id)

          if source_column is None:

              raise NotFoundError("Card not found")



          board = boards_service.assert_board_access(user_id, source_column.board_id)



          # BE-023: the administrator may move any card on their board.

          # A member may move only an unassigned card or a card assigned

          # to themselves.

          is_administrator = board.owner_id == user_id

          if not is_administrator and card.assignee_id is not None and card.assignee_id != user_id:

              raise ForbiddenError("You do not have access to this card")



          target_column = db.session.get(BoardColumn, target_column_id)

          if target_column is None:

              raise NotFoundError("Column not found")

          if target_column.board_id != board.id:

              # Cross-board move: invalid request, not an access failure

              # (BR-05). Nothing changes.

              raise ValidationFailure("column_id must belong to the same board as the card")



          # --- Step 3: take the locks in the fixed hierarchy -----------

          # Board -> Columns (sorted by UUID) -> Cards (sorted by UUID).

          db.session.execute(

              select(type(board).\_\_table\_\_)

              .where(type(board).\_\_table\_\_.c.id == board.id)

              .with_for_update()

          )



          column_ids_sorted = sorted({source_column.id, target_column_id}, key=str)

          locked_columns = {

              row\.id: row

              for row in db.session.execute(

                  select(BoardColumn)

                  .where(BoardColumn.id.in\_(column_ids_sorted))

                  .order_by(BoardColumn.id)

                  .with_for_update()

              ).scalars()

          }

          locked_source_column = locked_columns.get(source_column.id)

          locked_target_column = locked_columns.get(target_column_id)

          if locked_source_column is None or locked_target_column is None:

              raise NotFoundError("Column not found")



          # Lock the moved card together with the target column's

          # active siblings, as one id-sorted set, card rows locked

          # only after the column rows (OA-4).

          sibling_rows = db.session.execute(

              active_cards_select()

              .where(BoardColumn.id == target_column_id)

              .where(Card.column_id == target_column_id)

          ).scalars().all()

          candidate_ids = sorted({card.id, \*(c.id for c in sibling_rows)}, key=str)

          locked_cards = {

              row\.id: row

              for row in db.session.execute(

                  active_cards_select()

                  .where(Card.id.in\_(candidate_ids))

                  .order_by(Card.id)

                  .with_for_update()

              ).scalars()

          }



          locked_card = locked_cards.get(card.id)

          if locked_card is None:

              # Soft-deleted or vanished between the read and the lock.

              raise NotFoundError("Card not found")



          # --- Revalidate after locking (Section 4.5) ------------------

          if locked_card.column_id != source_column.id:

              raise ConflictError("Resource changed, please retry")

          if locked_source_column.board_id != board.id or locked_target_column.board_id != board.id:

              raise ValidationFailure("column_id must belong to the same board as the card")



          was_done_before = \_is_done_column(locked_source_column)

          will_be_done_after = \_is_done_column(locked_target_column)



          # --- Step 4/5/6/7: siblings, slot, stored value, collision ---

          siblings_in_order = sorted(

              (c for c in locked_cards.values() if c.id != locked_card.id),

              key=lambda c: c.order,

          )

          stored_order, needs_reindex = \_compute_order_for_slot(siblings_in_order, proposed_order)



          if needs_reindex:

              slot = \_recompute_slot(siblings_in_order, proposed_order)

              new_orders = \_reindexed_orders(siblings_in_order, locked_card, slot)

              for sibling in siblings_in_order:

                  sibling.order = new_orders[sibling.id]

              stored_order = new_orders[locked_card.id]



          # --- Step 8: write column_id, order, completed_at ------------

          now = utc_now()

          newly_completed = False

          if not was_done_before and will_be_done_after:

              locked_card.completed_at = now

              newly_completed = True

          elif was_done_before and not will_be_done_after:

              locked_card.completed_at = None

          # Done -> Done: completed_at is left exactly as it was.



          locked_card.column_id = target_column_id

          locked_card.order = stored_order



          # --- Notifications (OA-5), only when newly completed --------

          if newly_completed:

              recipients: set[uuid.UUID] = set()

              if locked_card.assignee_id is not None:

                  recipients.add(locked_card.assignee_id)

              recipients.add(board.owner_id)

              recipients.discard(user_id)  # the acting user never notifies themselves



              for recipient_id in recipients:

                  notifications_service.create_notification(

                      user_id=recipient_id,

                      card_id=locked_card.id,

                      type\_="card_completed",

                      message=f'Card "{locked_card.title}" was moved to Done',

                  )



          db.session.commit()

          return locked_card



      except OperationalError:

          # Defensive fallback for a PostgreSQL deadlock or serialization

          # failure (SQLSTATE 40P01 / 40001), OA-4 Section 4.5.

          db.session.rollback()

          raise ConflictError("Conflict, please retry")

      except Exception:

          db.session.rollback()

          raise



  **backend/app/blueprints/cards/routes.py**



  """routes.py for the cards blueprint. HTTP only: no queries, no

  authorization decisions, no SQLAlchemy (BE-003, BE-006). This excerpt

  covers PATCH /api/cards/\<card_id>/position (R15).

  """

  from \_\_future\_\_ import annotations



  from flask import Blueprint, request

  from flask_jwt_extended import get_jwt_identity, jwt_required

  from marshmallow import fields as ma_fields



  from app.errors import ValidationFailure

  from app.http import json_body, ok

  from app.blueprints.cards import service as cards_service

  from app.blueprints.cards.schema import card_position_schema, card_schema



  cards_bp = Blueprint("cards", \_\_name\_\_)



  \_card_id_field = ma_fields.UUID(error_messages={"invalid": "Invalid card id"})





  def \_parse_card_id(raw_card_id: str):

      try:

          return \_card_id_field.deserialize(raw_card_id)

      except Exception as exc:  # marshmallow\.ValidationError

          raise ValidationFailure("Invalid card id") from exc





  @cards_bp.route("/api/cards/\<card_id>/position", methods=["PATCH"])

  @jwt_required()

  def move_card_position(card_id: str):

      acting_user_id = get_jwt_identity()



      parsed_card_id = \_parse_card_id(card_id)

      body = json_body(request)

      data = card_position_schema.load(body)



      updated_card = cards_service.move_card(acting_user_id, parsed_card_id, data)



      return ok(card_schema.dump(updated_card), status=200)



  ***Notes on what the service function relies on (already fixed by the spec, not re-implemented here)***



  - app.errors (NotFoundError 404, ForbiddenError 403, ConflictError 409, ValidationFailure 400) and app.http (json_body, ok) are application-level helpers per specs/design.md Section 5.2/5.5, registered

  once in create_app.

  - boards.service.assert_board_access(user_id, board_id) is the single shared access-check function (BE-023); it raises NotFoundError/ForbiddenError and returns the Board.

  - notifications.service.create_notification(...) only adds the row to the session and does not commit, so it participates in this function's single transaction (BE-016, OA-5).

  - Lock order strictly follows OA-4: Board row, then Column rows sorted by UUID, then Card rows sorted by UUID, with revalidation after locking, and a 409 on a stale resource or a deadlock/serialization

  failure.