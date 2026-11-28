/** Covers AC-FR-FE-018.3 to .5 (typed errors). */
import {
  ApiError,
  GENERIC_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  isAbortError,
  isApiError,
  toUserMessage,
} from "@/lib/errors";

describe("errors", () => {
  it("AC-FR-FE-018.3: ApiError carries statusCode and message", () => {
    const error = new ApiError("Forbidden", 403);
    expect(error).toBeInstanceOf(Error);
    expect(error.statusCode).toBe(403);
    expect(error.message).toBe("Forbidden");
    expect(error.aborted).toBe(false);
  });

  it("isApiError distinguishes ApiError from other values", () => {
    expect(isApiError(new ApiError("x", 400))).toBe(true);
    expect(isApiError(new Error("x"))).toBe(false);
    expect(isApiError({ statusCode: 400, message: "x" })).toBe(false);
    expect(isApiError(null)).toBe(false);
  });

  it("AC-FR-FE-018.5: isAbortError recognises the abort-marked ApiError and a native AbortError only", () => {
    expect(isAbortError(new ApiError("c", 0, { aborted: true }))).toBe(true);
    expect(isAbortError(Object.assign(new Error("a"), { name: "AbortError" }))).toBe(true);
    expect(isAbortError(new ApiError("n", 0))).toBe(false);
    expect(isAbortError(new Error("x"))).toBe(false);
    expect(isAbortError(undefined)).toBe(false);
  });

  it("toUserMessage returns the backend message, a network message or a generic message", () => {
    expect(toUserMessage(new ApiError("Only the author can modify this comment", 403))).toBe(
      "Only the author can modify this comment",
    );
    expect(toUserMessage(new ApiError("anything", 0))).toBe(NETWORK_ERROR_MESSAGE);
    expect(toUserMessage(new ApiError("", 500))).toBe(GENERIC_ERROR_MESSAGE);
    expect(toUserMessage(new Error("internal detail"))).toBe(GENERIC_ERROR_MESSAGE);
    expect(toUserMessage("boom")).toBe(GENERIC_ERROR_MESSAGE);
  });
});
