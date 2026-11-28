/**
 * Types mirroring the API `data` shapes of specs/design.md §7.2 (FE-035).
 * Timestamps are ISO 8601 strings. Ids are UUID strings.
 */

export interface ApiEnvelope<T> {
  data: T;
}

export interface ApiErrorBody {
  error: string;
}

export type Role = "administrator" | "member";
export type Priority = "low" | "medium" | "high";

export interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export interface LoginResult {
  access_token: string;
  user: User;
}

export interface Board {
  id: string;
  name: string;
  owner_id: string;
  /** The viewer's role on this board. */
  role: Role;
  created_at: string;
  updated_at: string;
}

export interface Column {
  id: string;
  board_id: string;
  name: string;
  order: number;
  created_at: string;
  updated_at: string;
}

export interface Card {
  id: string;
  column_id: string;
  title: string;
  description: string | null;
  priority: Priority;
  due_date: string | null;
  assignee_id: string | null;
  order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BoardMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  assigned_cards: number;
}

export interface ColumnWithCards extends Column {
  cards: Card[];
}

export interface BoardDetail extends Board {
  members: BoardMember[];
  columns: ColumnWithCards[];
}

/** Returned by `GET /api/cards` (R16). */
export interface CardWithBoard extends Card {
  board_id: string;
  board_name: string;
  column_name: string;
}

export interface Comment {
  id: string;
  card_id: string;
  author_id: string;
  author_name: string;
  content: string;
  created_at: string;
  updated_at: string;
}

/** Event types set by the backend (OA-5, specs/design.md Section 4.6). */
export type NotificationType =
  | "card_assigned"
  | "comment_added"
  | "card_completed";

export interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  card_id: string;
  board_id: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationPage {
  items: Notification[];
  page: number;
  per_page: number;
  has_next: boolean;
  /** Count of all unread notifications of the user, the same on every page. */
  unread_count: number;
}

export interface CardsPerColumn {
  column_id: string;
  column_name: string;
  card_count: number;
}

export interface CompletedThisWeek {
  count: number;
  week_start: string;
  week_end: string;
}

export interface MemberActivity {
  user_id: string;
  name: string;
  assigned_cards: number;
  comments: number;
}

export interface Analytics {
  board_id: string;
  cards_per_column: CardsPerColumn[];
  completed_this_week: CompletedThisWeek;
  member_activity: MemberActivity[];
}

/** Result of every DELETE route. */
export interface DeleteResult {
  id: string;
  deleted: true;
}
