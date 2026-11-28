Now I'll write the final answer with the three files.



  ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────



  **backend/app/blueprints/comments/schema.py**



  """Marshmallow schemas for the comments blueprint.



  Validates and serializes request and response bodies only. No queries,

  authorization or business rules live here (see service.py).

  """

  from marshmallow import Schema, fields, validate, EXCLUDE, RAISE





  class CardIdPathSchema(Schema):

      """Validates the \`card_id\` path parameter of POST/GET /api/cards/\<card_id>/comments."""



      class Meta:

          unknown = RAISE



      card_id = fields.UUID(required=True, error_messages={

          "invalid": "Invalid card id",

          "null": "Invalid card id",

          "required": "Invalid card id",

      })





  class CommentIdPathSchema(Schema):

      """Validates the \`comment_id\` path parameter of PATCH/DELETE /api/comments/\<comment_id>."""



      class Meta:

          unknown = RAISE



      comment_id = fields.UUID(required=True, error_messages={

          "invalid": "Invalid comment id",

          "null": "Invalid comment id",

          "required": "Invalid comment id",

      })





  class CommentCreateSchema(Schema):

      """Body of POST /api/cards/\<card_id>/comments.



      \`author_id\`, \`card_id\`, \`id\` and timestamps are never accepted here, so a

      client that sends them gets 400 (unknown field) and the value is never used.

      """



      class Meta:

          unknown = RAISE



      content = fields.String(

          required=True,

          validate=validate.Length(min=1, max=2000),

          error_messages={

              "required": "content is required",

              "null": "content is required",

              "invalid": "content must be a string",

          },

      )





  class CommentUpdateSchema(Schema):

      """Body of PATCH /api/comments/\<comment_id>."""



      class Meta:

          unknown = RAISE



      content = fields.String(

          required=True,

          validate=validate.Length(min=1, max=2000),

          error_messages={

              "required": "content is required",

              "null": "content is required",

              "invalid": "content must be a string",

          },

      )





  class CommentResponseSchema(Schema):

      """Serializes a Comment for the \`data\` envelope."""



      class Meta:

          unknown = EXCLUDE



      id = fields.UUID(dump_only=True)

      card_id = fields.UUID(dump_only=True)

      author_id = fields.UUID(dump_only=True)

      content = fields.String(dump_only=True)

      created_at = fields.DateTime(dump_only=True, format="iso")

      updated_at = fields.DateTime(dump_only=True, format="iso")





  comment_response_schema = CommentResponseSchema()

  comment_list_response_schema = CommentResponseSchema(many=True)



  ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────



  **backend/app/blueprints/comments/service.py**



  """Business logic for the comments blueprint.



  Queries, authorization, transactions and domain exceptions live here.

  Takes plain arguments only (UUIDs, validated strings), never the Flask

  request or response objects (see routes.py / schema.py).

  """

  import uuid



  from sqlalchemy import select



  from app.extensions import db

  from app.errors import NotFoundError, ForbiddenError

  from app.models import Card, Column as BoardColumn, Comment, Board

  from app.blueprints.boards import service as boards_service

  from app.blueprints.notifications import service as notifications_service





  def \_load_active_card(card_id: uuid.UUID) -> Card:

      """Returns the card if it exists and is not soft-deleted, else 404.



      A card with \`deleted_at\` set is treated as nonexistent for every

      comment operation, matching the rule for every other card read.

      """

      card = db.session.get(Card, card_id)

      if card is None or card.deleted_at is not None:

          raise NotFoundError("Card not found")

      return card





  def \_board_for_card(card: Card) -> Board:

      """Resolves a card's board by following column_id -> Column.board_id.



      A Card has no direct board reference.

      """

      column = db.session.get(BoardColumn, card.column_id)

      if column is None:

          raise NotFoundError("Card not found")

      board = db.session.get(Board, column.board_id)

      if board is None:

          raise NotFoundError("Card not found")

      return board





  def create_comment(user_id: uuid.UUID, card_id: uuid.UUID, content: str) -> Comment:

      """Creates a comment authored by user_id on card_id, with notifications.



      In one transaction: the comment is inserted, then a notification is

      created for the card's assignee (if any) and for the board's

      administrator, except the acting user is never notified about their

      own comment, and a user who is both assignee and administrator is

      notified only once. Commits once; rolls back on any failure.

      """

      card = \_load_active_card(card_id)

      board = \_board_for_card(card)

      boards_service.assert_board_access(user_id, board.id)



      try:

          comment = Comment(card_id=card.id, author_id=user_id, content=content)

          db.session.add(comment)



          recipients = set()

          if card.assignee_id is not None:

              recipients.add(card.assignee_id)

          recipients.add(board.owner_id)

          recipients.discard(user_id)



          for recipient_id in recipients:

              notifications_service.create_notification(

                  user_id=recipient_id,

                  card_id=card.id,

                  notification_type="comment_added",

                  message=f'A new comment was added to "{card.title}"',

              )



          db.session.commit()

      except Exception:

          db.session.rollback()

          raise



      return comment





  def list_comments(user_id: uuid.UUID, card_id: uuid.UUID) -> list[Comment]\:

      """Returns a card's comments, oldest first. Read-only, no commit."""

      card = \_load_active_card(card_id)

      board = \_board_for_card(card)

      boards_service.assert_board_access(user_id, board.id)



      statement = (

          select(Comment)

          .where(Comment.card_id == card.id)

          .order_by(Comment.created_at.asc(), Comment.id.asc())

      )

      return list(db.session.execute(statement).scalars())





  def \_load_comment_for_author(user_id: uuid.UUID, comment_id: uuid.UUID) -> Comment:

      """Loads a comment on an active card and enforces strict author-only access.



      404 for an unknown comment or one whose card is soft-deleted or missing.

      403 if the caller is not the comment's author, with no override for the

      board administrator or anyone else.

      """

      comment = db.session.get(Comment, comment_id)

      if comment is None:

          raise NotFoundError("Comment not found")



      card = db.session.get(Card, comment.card_id)

      if card is None or card.deleted_at is not None:

          raise NotFoundError("Comment not found")



      if comment.author_id != user_id:

          raise ForbiddenError("Only the author can modify this comment")



      return comment





  def update_comment(user_id: uuid.UUID, comment_id: uuid.UUID, content: str) -> Comment:

      """Updates a comment's content. Only the author may do this. No notification."""

      comment = \_load_comment_for_author(user_id, comment_id)



      try:

          comment.content = content

          db.session.commit()

      except Exception:

          db.session.rollback()

          raise



      return comment





  def delete_comment(user_id: uuid.UUID, comment_id: uuid.UUID) -> None:

      """Deletes a comment. Only the author may do this. No notification."""

      comment = \_load_comment_for_author(user_id, comment_id)



      try:

          db.session.delete(comment)

          db.session.commit()

      except Exception:

          db.session.rollback()

          raise



  ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────



  **backend/app/blueprints/comments/routes.py**



  """HTTP layer for the comments blueprint.



  Reads the request, enforces the JWT, validates with schema.py, calls

  service.py, and returns the envelope. No db.session, queries, commits or

  hand-built domain error responses here.

  """

  from flask import Blueprint

  from flask_jwt_extended import jwt_required, get_jwt_identity



  from app.http import json_body, ok

  from app.errors import ValidationFailure

  from app.blueprints.comments import service

  from app.blueprints.comments.schema import (

      CardIdPathSchema,

      CommentIdPathSchema,

      CommentCreateSchema,

      CommentUpdateSchema,

      comment_response_schema,

      comment_list_response_schema,

  )



  comments_bp = Blueprint("comments", \_\_name\_\_)





  @comments_bp.route("/cards/\<card_id>/comments", methods=["POST"])

  @jwt_required()

  def create_comment(card_id):

      path = CardIdPathSchema().load({"card_id": card_id})

      body = CommentCreateSchema().load(json_body())



      user_id = get_jwt_identity()

      comment = service.create_comment(

          user_id=user_id,

          card_id=path["card_id"],

          content=body["content"],

      )

      return ok(comment_response_schema.dump(comment), status=201)





  @comments_bp.route("/cards/\<card_id>/comments", methods=["GET"])

  @jwt_required()

  def list_comments(card_id):

      path = CardIdPathSchema().load({"card_id": card_id})



      user_id = get_jwt_identity()

      comments = service.list_comments(user_id=user_id, card_id=path["card_id"])

      return ok(comment_list_response_schema.dump(comments), status=200)





  @comments_bp.route("/comments/\<comment_id>", methods=["PATCH"])

  @jwt_required()

  def update_comment(comment_id):

      path = CommentIdPathSchema().load({"comment_id": comment_id})

      body = CommentUpdateSchema().load(json_body())



      user_id = get_jwt_identity()

      comment = service.update_comment(

          user_id=user_id,

          comment_id=path["comment_id"],

          content=body["content"],

      )

      return ok(comment_response_schema.dump(comment), status=200)





  @comments_bp.route("/comments/\<comment_id>", methods=["DELETE"])

  @jwt_required()

  def delete_comment(comment_id):

      path = CommentIdPathSchema().load({"comment_id": comment_id})



      user_id = get_jwt_identity()

      service.delete_comment(user_id=user_id, comment_id=path["comment_id"])

      return ok({"id": str(path["comment_id"]), "deleted": True}, status=200)



  Notes on assumptions, matching the project's established conventions (specs/design.md §5.1–5.9, §6):



  - app.extensions.db, app.errors.{NotFoundError, ForbiddenError, ValidationFailure}, app.http.{json_body, ok}, app.blueprints.boards.service.assert_board_access, and

  app.blueprints.notifications.service.create_notification are pre-existing shared modules per the design doc, not created here.

  - assert_board_access(user_id, board_id) is assumed to raise NotFoundError/ForbiddenError as documented; it covers "administrator and members may read/create" without a separate role check in this

  blueprint.

  - create_notification is assumed to add a Notification row to the session without committing (per design §4.6), so comment creation and its notifications commit atomically together.

  - Marshmallow's fields.UUID raises on the path schema .load() call, which app.errors is assumed to map to 400 the same way it maps body validation errors (per design §5.5).

  - Per FR-CMT-005 / the task's "strict, not even the administrator" rule, \_load_comment_for_author compares only comment.author_id, with no administrator bypass path anywhere in

  update_comment/delete_comment.