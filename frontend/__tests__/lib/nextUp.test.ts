/** T-WEB-13: selectNextUp ranking (AC-FR-FE-014.1, .2, .5, design §8.12, OQ-2). */
import { selectNextUp, sortByNextUp } from "@/lib/nextUp";
import type { CardWithBoard } from "@/types/api";

function card(overrides: Partial<CardWithBoard> & { id: string }): CardWithBoard {
  return {
    column_id: "col",
    title: overrides.id,
    description: null,
    priority: "medium",
    due_date: null,
    assignee_id: "me",
    order: 1024,
    completed_at: null,
    created_at: "2025-01-10T00:00:00+00:00",
    updated_at: "2025-01-10T00:00:00+00:00",
    board_id: "b1",
    board_name: "Board",
    column_name: "Ideas",
    ...overrides,
  };
}

describe("selectNextUp (AC-FR-FE-014.5: the recorded ranking rule)", () => {
  it("AC-FR-FE-014.2: returns null when there is no eligible card", () => {
    expect(selectNextUp([])).toBeNull();
    expect(selectNextUp([card({ id: "a", completed_at: "2025-02-01T00:00:00+00:00" })])).toBeNull();
  });

  it("AC-FR-FE-014.5: never selects a completed card", () => {
    const done = card({ id: "a", due_date: "2020-01-01T12:00:00+00:00", priority: "high", completed_at: "2025-02-01T00:00:00+00:00" });
    const open = card({ id: "b", due_date: "2030-01-01T12:00:00+00:00", priority: "low" });
    expect(selectNextUp([done, open])?.id).toBe("b");
  });

  it("step 1: the earlier due date wins over priority", () => {
    const late = card({ id: "a", due_date: "2025-06-02T12:00:00+00:00", priority: "high" });
    const early = card({ id: "b", due_date: "2025-06-01T12:00:00+00:00", priority: "low" });
    expect(selectNextUp([late, early])?.id).toBe("b");
  });

  it("step 1: a card without a due date ranks after every card with one", () => {
    const none = card({ id: "a", priority: "high" });
    const dated = card({ id: "b", due_date: "2099-01-01T12:00:00+00:00", priority: "low" });
    expect(selectNextUp([none, dated])?.id).toBe("b");
    expect(selectNextUp([dated, none])?.id).toBe("b");
  });

  it("step 1: an overdue card ranks first", () => {
    const overdue = card({ id: "a", due_date: "2000-01-01T12:00:00+00:00", priority: "low" });
    const upcoming = card({ id: "b", due_date: "2099-01-01T12:00:00+00:00", priority: "high" });
    expect(selectNextUp([upcoming, overdue])?.id).toBe("a");
  });

  it("step 2: with equal due dates, higher priority wins (high, medium, low)", () => {
    const cards = [
      card({ id: "a", due_date: "2025-06-01T12:00:00+00:00", priority: "low" }),
      card({ id: "b", due_date: "2025-06-01T12:00:00+00:00", priority: "medium" }),
      card({ id: "c", due_date: "2025-06-01T12:00:00+00:00", priority: "high" }),
    ];
    expect(sortByNextUp(cards).map((c) => c.id)).toEqual(["c", "b", "a"]);
    expect(selectNextUp(cards)?.id).toBe("c");
  });

  it("step 2: priority breaks the tie between cards without a due date", () => {
    const low = card({ id: "a", priority: "low" });
    const high = card({ id: "b", priority: "high" });
    expect(selectNextUp([low, high])?.id).toBe("b");
  });

  it("step 3: with equal due date and priority, the earlier created_at wins", () => {
    const newer = card({ id: "a", due_date: "2025-06-01T12:00:00+00:00", created_at: "2025-01-12T00:00:00+00:00" });
    const older = card({ id: "b", due_date: "2025-06-01T12:00:00+00:00", created_at: "2025-01-11T00:00:00+00:00" });
    expect(selectNextUp([newer, older])?.id).toBe("b");
  });

  it("step 4: with everything else equal, the smaller id wins", () => {
    const larger = card({ id: "bbb" });
    const smaller = card({ id: "aaa" });
    expect(selectNextUp([larger, smaller])?.id).toBe("aaa");
    expect(selectNextUp([smaller, larger])?.id).toBe("aaa");
  });

  it("does not change the input array", () => {
    const cards = [card({ id: "b" }), card({ id: "a" })];
    selectNextUp(cards);
    sortByNextUp(cards);
    expect(cards.map((c) => c.id)).toEqual(["b", "a"]);
  });
});
