/**
 * FR-FE-012: the list loads when the card opens. A slow first load must not remove or revert
 * what the user added or edited while it was running (seen on the deployed application).
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CommentList from "@/components/CommentList";
import type { Comment } from "@/types/api";

jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

function comment(id: string, content: string): Comment {
  const stamp = "2025-01-01T00:00:00+00:00";
  return { id, card_id: "k1", author_id: "u1", author_name: "Ana", content, created_at: stamp, updated_at: stamp };
}

function setup() {
  let finishLoad: (comments: Comment[] | null) => void = () => {};
  const actions = {
    listComments: jest.fn(() => new Promise<Comment[] | null>((resolve) => (finishLoad = resolve))),
    createComment: jest.fn(async () => comment("new", "Added early")),
    updateComment: jest.fn(async () => comment("new", "Edited early")),
  };
  render(<CommentList cardId="k1" actions={actions} />);
  return { load: (comments: Comment[]) => act(async () => finishLoad(comments)) };
}

async function addComment(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Add a comment"), "Added early");
  await user.click(screen.getByRole("button", { name: "Post comment" }));
}

const shown = () => screen.queryAllByRole("listitem").map((item) => item.querySelector("p.whitespace-pre-wrap")?.textContent);

describe("CommentList while the first load is running", () => {
  it("keeps a comment added before a load answered without it", async () => {
    const { load } = setup();
    await addComment(userEvent.setup());

    await load([comment("old", "Earlier comment")]);

    expect(shown()).toEqual(["Earlier comment", "Added early"]);
  });

  it("keeps an edit and shows no duplicate when the load answers with the old text", async () => {
    const { load } = setup();
    const user = userEvent.setup();
    await addComment(user);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.clear(screen.getByLabelText("Edit comment"));
    await user.type(screen.getByLabelText("Edit comment"), "Edited early");
    await user.click(screen.getByRole("button", { name: "Save comment" }));

    await load([comment("new", "Added early")]);

    expect(shown()).toEqual(["Edited early"]);
  });
});
