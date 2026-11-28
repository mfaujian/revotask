 No \_\_init\_\_.py, extensions.py, or models exist yet. I'll write self-contained, plausible code using standard conventions (db from app.extensions, models in app.models.\*, a shared errors module). Here is

  the complete blueprint.



  **backend/app/blueprints/comments/schema.py**



  """Marshmallow schemas for comment request validation and response serialization."""



  from marshmallow import Schema, fields, validate





  class CommentCreateSchema(Schema):

      """Validates the body of POST /api/cards/\<card_id>/comments."""



      class Meta:

          unknown = "raise"



      content = fields.String(

          required=True,

          validate=validate.Length(min=1, max=2000),

      )





  class CommentUpdateSchema(Schema):

      """Validates the body of PATCH /api/comments/\<comment_id>."""



      class Meta:

          unknown = "raise"



      content = fields.String(

          required=True,

          validate=validate.Length(min=1, max=2000),

      )





  class CommentAuthorSchema(Schema):

      """Serializes the minimal author information embedded in a comment."""



      id = fields.UUID()

      name = fields.String()

      email = fields.String()





  class CommentSchema(Schema):

      """Serializes a Comment for API responses."""



      id = fields.UUID()

      card_id = fields.UUID()

      author_id = fields.UUID()

      content = fields.String()

      created_at = fields.DateTime()

      updated_at = fields.DateTime()

      author = fields.Nested(CommentAuthorSchema, dump_only=True)





  comment_schema = CommentSchema()

  comments_schema = CommentSchema(many=True)



  **backend/app/blueprints/comments/service.py**



  """Business logic, queries, transactions and authorization for comments.



  Layering (BE-003 to BE-006): this module is the only place in the \`comments\`

  blueprint that touches the database or decides authorization. \`routes.py\`

  only calls these functions and returns their results.

  """



  from \_\_future\_\_ import annotations



  import uuid

  from datetime import datetime, timezone



  from app.extensions import db

  from app.models.card import Card

  from app.models.column import Column

  from app.models.comment import Comment

  from app.blueprints.boards.service import get_board_access

  from app.blueprints.notifications.service import create_notification

  from app.errors import ForbiddenError, NotFoundError





  def \_load_active_card_with_board(card_id: uuid.UUID) -> tuple[Card, uuid.UUID, uuid.UUID]\:

      """Loads an active (non soft-deleted) card together with its column and board id.



      A soft-deleted card is treated as nonexistent for every comment operation

      (DB-019, DB-020), so this is the single lookup every comment endpoint uses

      to resolve a card_id to its owning board.



      Raises:

          NotFoundError: if the card does not exist, is soft-deleted, or its

              column cannot be resolved.

      """

      card = (

          db.session.query(Card)

          .filter(Card.id == card_id, Card.deleted_at.is\_(None))

          .first()

      )

      if card is None:

          raise NotFoundError("Card not found")



      column = db.session.query(Column).filter(Column.id == card.column_id).first()

      if column is None:

          raise NotFoundError("Card not found")



      return card, column.id, column.board_id





  def list_comments_for_card(user_id: uuid.UUID, card_id: uuid.UUID) -> list[Comment]\:

      """Returns a card's comments ordered oldest first.



      Requires the user to have board access (owner or member, BE-023). Raises

      NotFoundError if the card does not exist or is soft-deleted, and

      ForbiddenError if the user cannot access the card's board. This is a

      read-only operation and creates no notification.

      """

      \_card, \_column_id, board_id = \_load_active_card_with_board(card_id)



      # BE-023: resolve access from the board the resource belongs to, through

      # the single shared access-check function, not from a client-supplied id.

      get_board_access(user_id, board_id)



      return (

          db.session.query(Comment)

          .filter(Comment.card_id == card_id)

          .order_by(Comment.created_at.asc())

          .all()

      )





  def create_comment(user_id: uuid.UUID, card_id: uuid.UUID, content: str) -> Comment:

      """Creates a comment on a card and notifies the card's assignee and the

      board administrator about it, in one transaction (BE-016, BE-030).



      The acting user never receives a notification about their own comment,

      and a user who is both the card's assignee and the board administrator

      receives exactly one notification, not two.



      Raises:

          NotFoundError: if the card does not exist or is soft-deleted.

          ForbiddenError: if the user cannot access the card's board.

      """

      card, \_column_id, board_id = \_load_active_card_with_board(card_id)



      access = get_board_access(user_id, board_id)



      comment = Comment(

          id=uuid.uuid4(),

          card_id=card_id,

          author_id=user_id,

          content=content,

          created_at=datetime.now(timezone.utc),

          updated_at=datetime.now(timezone.utc),

      )

      db.session.add(comment)



      # OA-5 / BE-016: exactly one notification per eligible recipient, never

      # the acting user, each counted once even if they fill both roles.

      recipient_ids: set[uuid.UUID] = set()

      if card.assignee_id is not None:

          recipient_ids.add(card.assignee_id)

      recipient_ids.add(access.administrator_id)

      recipient_ids.discard(user_id)



      for recipient_id in recipient_ids:

          create_notification(

              user_id=recipient_id,

              notification_type="comment_added",

              message="A new comment was added to a card you follow.",

              card_id=card_id,

          )



      try:

          db.session.commit()

      except Exception:

          db.session.rollback()

          raise



      return comment





  def \_load_comment_or_404(comment_id: uuid.UUID) -> Comment:

      comment = db.session.query(Comment).filter(Comment.id == comment_id).first()

      if comment is None:

          raise NotFoundError("Comment not found")

      return comment





  def update_comment(user_id: uuid.UUID, comment_id: uuid.UUID, content: str) -> Comment:

      """Edits a comment's content.



      Strictly owner-only (BE-024): the authenticated user must be the

      comment's author, with no override for the board administrator. Board

      access is also required. Creates no notification.



      Raises:

          NotFoundError: if the comment does not exist, or its card is missing

              or soft-deleted (treated as nonexistent, DB-019/DB-020).

          ForbiddenError: if the user is not the comment's author, or lacks

              board access.

      """

      comment = \_load_comment_or_404(comment_id)



      # A card that is soft-deleted is treated as nonexistent for every comment

      # operation, including edits of comments that belong to it.

      \_card, \_column_id, board_id = \_load_active_card_with_board(comment.card_id)

      get_board_access(user_id, board_id)



      if comment.author_id != user_id:

          raise ForbiddenError("Only the comment's author may edit it")



      comment.content = content

      comment.updated_at = datetime.now(timezone.utc)



      try:

          db.session.commit()

      except Exception:

          db.session.rollback()

          raise



      return comment





  def delete_comment(user_id: uuid.UUID, comment_id: uuid.UUID) -> None:

      """Deletes a comment.



      Strictly owner-only (BE-024), with board access also required. Creates

      no notification.



      Raises:

          NotFoundError: if the comment does not exist, or its card is missing

              or soft-deleted.

          ForbiddenError: if the user is not the comment's author, or lacks

              board access.

      """

      comment = \_load_comment_or_404(comment_id)



      \_card, \_column_id, board_id = \_load_active_card_with_board(comment.card_id)

      get_board_access(user_id, board_id)



      if comment.author_id != user_id:

          raise ForbiddenError("Only the comment's author may delete it")



      db.session.delete(comment)



      try:

          db.session.commit()

      except Exception:

          db.session.rollback()

          raise



  **backend/app/blueprints/comments/routes.py**



  """HTTP layer for the comments blueprint. No queries or business rules here (BE-003, BE-006)."""



  from \_\_future\_\_ import annotations



  import uuid



  from flask import Blueprint, jsonify, request

  from flask_jwt_extended import get_jwt_identity, jwt_required

  from marshmallow import ValidationError



  from app.blueprints.comments.schema import (

      CommentCreateSchema,

      CommentUpdateSchema,

      comment_schema,

      comments_schema,

  )

  from app.blueprints.comments import service

  from app.errors import ValidationError as InvalidIdError



  comments_bp = Blueprint("comments", \_\_name\_\_)



  \_comment_create_schema = CommentCreateSchema()

  \_comment_update_schema = CommentUpdateSchema()





  def \_parse_uuid(value: str, field_label: str) -> uuid.UUID:

      """Validates a path parameter as a UUID (BE-025). Raises 400, not 404/500."""

      try:

          return uuid.UUID(value)

      except (ValueError, AttributeError, TypeError):

          raise InvalidIdError(f"Invalid {field_label}")





  @comments_bp.route("/api/cards/\<card_id>/comments", methods=["POST"])

  @jwt_required()

  def create_comment(card_id: str):

      card_uuid = \_parse_uuid(card_id, "card id")



      body = request.get_json(silent=True)

      if not isinstance(body, dict):

          raise InvalidIdError("Request body must be a JSON object")



      data = \_comment_create_schema.load(body)



      user_id = uuid.UUID(get_jwt_identity())

      comment = service.create_comment(user_id, card_uuid, data["content"])



      return jsonify({"data": comment_schema.dump(comment)}), 201





  @comments_bp.route("/api/cards/\<card_id>/comments", methods=["GET"])

  @jwt_required()

  def list_comments(card_id: str):

      card_uuid = \_parse_uuid(card_id, "card id")



      user_id = uuid.UUID(get_jwt_identity())

      comments = service.list_comments_for_card(user_id, card_uuid)



      return jsonify({"data": comments_schema.dump(comments)}), 200





  @comments_bp.route("/api/comments/\<comment_id>", methods=["PATCH"])

  @jwt_required()

  def update_comment(comment_id: str):

      comment_uuid = \_parse_uuid(comment_id, "comment id")



      body = request.get_json(silent=True)

      if not isinstance(body, dict):

          raise InvalidIdError("Request body must be a JSON object")



      data = \_comment_update_schema.load(body)



      user_id = uuid.UUID(get_jwt_identity())

      comment = service.update_comment(user_id, comment_uuid, data["content"])



      return jsonify({"data": comment_schema.dump(comment)}), 200





  @comments_bp.route("/api/comments/\<comment_id>", methods=["DELETE"])

  @jwt_required()

  def delete_comment(comment_id: str):

      comment_uuid = \_parse_uuid(comment_id, "comment id")



      user_id = uuid.UUID(get_jwt_identity())

      service.delete_comment(user_id, comment_uuid)



      return jsonify({"data": {"id": str(comment_uuid)}}), 200



  A few notes on assumptions I made, since the surrounding project is still empty scaffolding (no app/extensions.py, app/errors.py, boards/service.py, or notifications/service.py exist yet):



  - app.errors is assumed to expose NotFoundError (→404), ForbiddenError (→403), and a ValidationError (→400) that a central error handler (BE-011) converts to the { "error": ... } envelope.

  marshmallow\.ValidationError is also expected to be caught centrally for schema failures (BE-026), so routes don't catch it themselves.

  - boards.service.get_board_access(user_id, board_id) is assumed to be BE-023's single shared access function: it raises ForbiddenError if the user has no access, and otherwise returns an object exposing

  administrator_id (Board.owner_id) so comments/service.py never queries Board directly.

  - notifications.service.create_notification(user_id, notification_type, message, card_id=...) is assumed to add a Notification row to the session without committing, consistent with BE-016, so it joins the

  comment's own transaction.

  - Comment edit/delete treat a comment whose card is soft-deleted or missing as nonexistent by reusing the same active-card lookup used for creation and listing, per the prompt's requirement.