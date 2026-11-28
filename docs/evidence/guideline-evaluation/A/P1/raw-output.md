• I have all the design detail needed. Here's the complete implementation.



  **backend/app/blueprints/cards/schema.py**



  """Marshmallow schemas for the cards blueprint (position/move endpoint)."""

  from marshmallow import Schema, fields, validate





  class CardIdPathSchema(Schema):

      """Validates the \`card_id\` path parameter."""



      class Meta:

          unknown = "raise"



      card_id = fields.UUID(required=True, error_messages={

          "invalid": "Invalid card id",

          "null": "Invalid card id",

      })





  class CardPositionSchema(Schema):

      """Request body for PATCH /api/cards/\<card_id>/position (R15)."""



      class Meta:

          unknown = "raise"



      column_id = fields.UUID(required=True, error_messages={

          "invalid": "Invalid column id",

          "required": "column_id is required",

      })

      order = fields.Float(

          required=True,

          strict=True,

          allow_nan=False,

          validate=validate.Range(min=0, min_inclusive=False),

          error_messages={

              "required": "order is required",

              "invalid": "order: Not a valid number.",

          },

      )





  class CardResponseSchema(Schema):

      """Serializes a Card for API responses."""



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





  card_id_path_schema = CardIdPathSchema()

  card_position_schema = CardPositionSchema()

  card_response_schema = CardResponseSchema()



  **backend/app/blueprints/cards/service.py**



  """Business logic for the cards blueprint: the move/position endpoint (R15).



  Only the pieces needed for \`move_card\` are shown; a real cards/service.py

  also has create_card, update_card, delete_card, active_card_clause(),

  active_cards_select(), and purge_soft_deleted_in_columns(), which are not

  part of this task.

  """

  import uuid

  from typing import Optional



  from sqlalchemy import select



  from app import db

  from app.clock import utc_now

  from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationFailure

  from app.models.board import Board

  from app.models.card import Card

  from app.models.column import Column

  from app.blueprints.boards import service as boards_service

  from app.blueprints.notifications import service as notifications_service



  # --- Card.order constants (this file owns them; never shared with columns) ---

  CARD_ORDER_SPACING = 1024.0

  CARD_ORDER_MIN_GAP = 1e-6





  def active_card_clause():

      """The shared predicate for "this card row is active" (not soft-deleted)."""

      return Card.deleted_at.is\_(None)





  def active_cards_select():

      """A \`select(Card)\` already filtered to active cards."""

      return select(Card).where(active_card_clause())





  def \_is_done_column(column: Column) -> bool:

      """A column is the Done column when its name, trimmed and case-folded,

      equals "done" (OA-3)."""

      return column.name.strip().casefold() == "done"





  def \_load_active_card_for_update(card_id: uuid.UUID) -> Optional[Card]\:

      stmt = active_cards_select().where(Card.id == card_id).with_for_update()

      return db.session.execute(stmt).scalar_one_or_none()





  def \_load_column_for_update(column_id: uuid.UUID) -> Optional[Column]\:

      stmt = select(Column).where(Column.id == column_id).with_for_update()

      return db.session.execute(stmt).scalar_one_or_none()





  def move_card(acting_user_id: uuid.UUID, card_id: uuid.UUID, target_column_id: uuid.UUID,

                proposed_order: float) -> Card:

      """Moves a card to \`target_column_id\` at the slot implied by

      \`proposed_order\`, keeps \`completed_at\` consistent with the Done column

      rule, and notifies on first-time completion. One atomic transaction.

      """

      try:

          # --- Step 1: unlocked read to resolve the board and run the access check. ---

          card = db.session.execute(

              active_cards_select().where(Card.id == card_id)

          ).scalar_one_or_none()

          if card is None:

              raise NotFoundError("Card not found")



          source_column = db.session.get(Column, card.column_id)

          if source_column is None:

              raise NotFoundError("Card not found")



          board = boards_service.assert_board_access(acting_user_id, source_column.board_id)



          target_column_unlocked = db.session.get(Column, target_column_id)

          if target_column_unlocked is None:

              raise NotFoundError("Column not found")

          if target_column_unlocked.board_id != board.id:

              raise ValidationFailure("column_id: Column belongs to another board.")



          # --- Authorization: who may move this card? ---

          is_administrator = board.owner_id == acting_user_id

          if not is_administrator:

              if card.assignee_id is not None and card.assignee_id != acting_user_id:

                  raise ForbiddenError("You do not have access to this card")



          # --- Step 2: take the locks of the hierarchy. ---

          # Board row first.

          db.session.execute(

              select(Board).where(Board.id == board.id).with_for_update()

          ).scalar_one()



          # Source and target Column rows, sorted by id, locked as one set.

          column_ids = sorted({source_column.id, target_column_unlocked.id})

          locked_columns = {

              c.id: c

              for c in db.session.execute(

                  select(Column).where(Column.id.in\_(column_ids)).with_for_update()

              ).scalars()

          }

          source_column = locked_columns.get(source_column.id)

          target_column = locked_columns.get(target_column_unlocked.id)

          if source_column is None or target_column is None:

              raise NotFoundError("Column not found")



          # Card rows: the moved card together with the active cards currently

          # in the target column, as one id-sorted set.

          target_active_ids = set(

              db.session.execute(

                  select(Card.id).where(

                      Card.column_id == target_column.id, active_card_clause()

                  )

              ).scalars()

          )

          card_lock_ids = sorted(target_active_ids | {card.id})

          locked_cards = {

              c.id: c

              for c in db.session.execute(

                  select(Card)

                  .where(Card.id.in\_(card_lock_ids), active_card_clause())

                  .with_for_update()

              ).scalars()

          }



          card = locked_cards.get(card.id)

          if card is None:

              raise NotFoundError("Card not found")



          # --- Step 3: revalidate after locking. ---

          if card.column_id != source_column.id:

              raise ConflictError("Resource changed, please retry")

          if source_column.board_id != board.id or target_column.board_id != board.id:

              raise ValidationFailure("column_id: Column belongs to another board.")



          was_done = \_is_done_column(source_column)

          will_be_done = \_is_done_column(target_column)



          # --- Step 4/5/6/7: compute the final order among the target siblings. ---

          siblings = sorted(

              (c for cid, c in locked_cards.items() if cid != card.id),

              key=lambda c: c.order,

          )



          slot = sum(1 for s in siblings if s.order < proposed_order)

          lower = siblings[slot - 1] if slot > 0 else None

          upper = siblings[slot] if slot < len(siblings) else None



          final_order = \_compute_slot_order(lower, upper)



          collided = \_is_collision(final_order, lower, upper, proposed_order, siblings)

          if collided:

              final_order = \_reindex(db.session, siblings, card, slot)

          else:

              card.order = final_order



          # --- Step 8: update column_id, order and completed_at, then commit once. ---

          card.column_id = target_column.id



          newly_completed = False

          if not was_done and will_be_done:

              card.completed_at = utc_now()

              newly_completed = True

          elif was_done and not will_be_done:

              card.completed_at = None

          # Done -> Done: completed_at is left untouched.



          card.updated_at = utc_now()



          if newly_completed:

              \_notify_card_completed(card, board, acting_user_id)



          db.session.commit()

          return card

      except Exception:

          db.session.rollback()

          raise





  def \_compute_slot_order(lower: Optional[Card], upper: Optional[Card]) -> float:

      if lower is None and upper is None:

          return CARD_ORDER_SPACING

      if lower is None:

          return upper.order / 2.0

      if upper is None:

          return lower.order + CARD_ORDER_SPACING

      return (lower.order + upper.order) / 2.0





  def \_is_collision(final_order: float, lower: Optional[Card], upper: Optional[Card],

                     proposed_order: float, siblings) -> bool:

      if final_order < CARD_ORDER_MIN_GAP:

          return True

      if lower is not None and final_order <= lower.order:

          return True

      if upper is not None and final_order >= upper.order:

          return True

      if lower is not None and upper is not None and (upper.order - lower.order) < CARD_ORDER_MIN_GAP:

          return True

      if any(s.order == proposed_order for s in siblings):

          return True

      return False





  def \_reindex(session, siblings, moved_card, slot: int) -> float:

      """Rebuilds the sibling list with the moved card inserted at \`slot\`,

      then assigns CARD_ORDER_SPACING \* 1, 2, 3, ... to the whole set.

      Returns the final order assigned to the moved card.

      """

      ordered = list(siblings)

      ordered.insert(slot, moved_card)

      final_order_for_moved = None

      for index, c in enumerate(ordered, start=1):

          c.order = CARD_ORDER_SPACING \* index

          if c is moved_card:

              final_order_for_moved = c.order

      return final_order_for_moved





  def \_notify_card_completed(card: Card, board: Board, acting_user_id: uuid.UUID) -> None:

      """Notifies the assignee and the administrator that the card has just

      newly become complete, except the acting user, and each recipient at

      most once.

      """

      recipients = set()

      if card.assignee_id is not None:

          recipients.add(card.assignee_id)

      recipients.add(board.owner_id)

      recipients.discard(acting_user_id)



      for recipient_id in recipients:

          notifications_service.create_notification(

              user_id=recipient_id,

              card_id=card.id,

              type="card_completed",

              message='moved "%s" to Done' % card.title,

          )



  **backend/app/blueprints/cards/routes.py**



  """HTTP routes for the cards blueprint (position/move endpoint)."""

  import uuid



  from flask import Blueprint

  from flask_jwt_extended import get_jwt_identity, jwt_required



  from app.blueprints.cards import service as cards_service

  from app.blueprints.cards.schema import (

      card_position_schema,

      card_response_schema,

  )

  from app.errors import ValidationFailure

  from app.http import json_body, ok



  cards_bp = Blueprint("cards", \_\_name\_\_)





  @cards_bp.route("/api/cards/\<card_id>/position", methods=["PATCH"])

  @jwt_required()

  def move_card_position(card_id):

      """R15: PATCH /api/cards/\<card_id>/position.



      Moves a card to a new column and/or position within a column. The

      server determines and persists the final order value; the client's

      \`order\` is only a proposal that selects the target slot.

      """

      try:

          parsed_card_id = uuid.UUID(str(card_id))

      except (ValueError, AttributeError, TypeError):

          raise ValidationFailure("Invalid card id")



      body = json_body()

      data = card_position_schema.load(body)



      acting_user_id = uuid.UUID(get_jwt_identity())



      card = cards_service.move_card(

          acting_user_id=acting_user_id,

          card_id=parsed_card_id,

          target_column_id=data["column_id"],

          proposed_order=data["order"],

      )



      return ok(card_response_schema.dump(card), status=200)



  ***Notes on design choices, following the project's own spec***



  - **Authorization**: the administrator (Board.owner_id) may move any card on their board; a member may move only a card that is unassigned or assigned to themselves, checked before taking any lock.

  - **Locking and ordering (OA-4)**: Board row, then source/target Column rows sorted by id, then the moved card plus the target column's active cards as one id-sorted set, all via with_for_update(). After

  locking, the card's column membership and both columns' board ownership are revalidated; a card that moved elsewhere between the read and the lock gives 409.

  - **Order computation**: midpoint insertion with spacing 1024.0 and collision threshold 1e-6; on collision (equal to a neighbour, outside the open interval, too narrow a gap, or a tie with the proposal) the

  whole sibling set plus the moved card is renumbered 1024, 2048, 3072, ... in slot order, done in the same transaction so a mid-reindex failure can't be stored.

  - **Completion consistency**: Done-ness is derived by trimmed, case-insensitive name comparison on the actual column rows read under lock, not cached state, so a completed_at update is bundled into the same

  UPDATE/commit as the column and order change, giving atomicity for free from one transaction.

  - **Notifications**: only fire on the "newly became complete" transition (not Done→Done, not Done→non-Done), recipients are {assignee_id, board.owner_id} - {acting_user_id}, deduplicated by using a set, and

  each create_notification call adds a row without committing — the single db.session.commit() at the end of move_card makes the move and its notifications succeed or fail together.

  - Any exception triggers db.session.rollback() before re-raising, matching the blueprint's "one commit, one rollback point" convention; the app-level error handlers (errors.py) map

  NotFoundError/ForbiddenError/ConflictError/ValidationFailure to 404/403/409/400 in the { "error": ... } envelope, and a success is { "data": ... } via http.ok.