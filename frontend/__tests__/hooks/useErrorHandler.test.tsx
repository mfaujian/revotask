/** T-WEB-03: useErrorHandler contract (FE-019, AC-FR-FE-020.1 to .3, AC-FR-FE-017.4). */
import { renderHook } from "@testing-library/react";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import { useErrorHandler } from "@/hooks/useErrorHandler";

const logout = jest.fn();

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ logout }),
}));
jest.mock("@/lib/toast", () => ({
  showError: jest.fn(),
}));

function setup() {
  return renderHook(() => useErrorHandler()).result.current;
}

describe("useErrorHandler", () => {
  beforeEach(() => jest.clearAllMocks());

  it("AC-FR-FE-020.1: shows the backend message for a 403 and does not log out", () => {
    setup()(new ApiError("You do not have access to this board", 403));
    expect(showError).toHaveBeenCalledWith("You do not have access to this board");
    expect(logout).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-020.2: a 401 shows the session-expired toast and logs out once", () => {
    setup()(new ApiError("Token has expired", 401));
    expect(showError).toHaveBeenCalledTimes(1);
    expect((showError as jest.Mock).mock.calls[0][0]).toMatch(/Your session expired/);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("AC-FR-FE-020.2: the 401 toast never contains the backend text or a token", () => {
    setup()(new ApiError("Bearer eyJ.secret.token", 401));
    expect((showError as jest.Mock).mock.calls[0][0]).not.toMatch(/eyJ/);
  });

  it("AC-FR-FE-003.2: a credential-failure 401 shows the backend message and does not log out", () => {
    setup()(new ApiError("Invalid email or password", 401), { credentialFailure: true });
    expect(showError).toHaveBeenCalledTimes(1);
    expect(showError).toHaveBeenCalledWith("Invalid email or password");
    expect(logout).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-020.2: a 401 with credentialFailure false is still an expired session", () => {
    setup()(new ApiError("Token has expired", 401), { credentialFailure: false });
    expect((showError as jest.Mock).mock.calls[0][0]).toMatch(/Your session expired/);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("AC-FR-FE-020.1, .3: credentialFailure changes nothing for other errors", () => {
    const handle = setup();
    handle(new ApiError("Email is not allowed", 400), { credentialFailure: true });
    handle("weird", { credentialFailure: true });
    handle(new ApiError("Request cancelled.", 0, { aborted: true }), { credentialFailure: true });
    expect((showError as jest.Mock).mock.calls).toEqual([
      ["Email is not allowed"],
      [expect.stringMatching(/something went wrong/i)],
    ]);
    expect(logout).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-020.3: a network failure shows a generic network message", () => {
    setup()(new ApiError("Network error. Check your connection and try again.", 0));
    expect(showError).toHaveBeenCalledWith(expect.stringMatching(/network error/i));
    expect(logout).not.toHaveBeenCalled();
  });

  it("shows a generic message for an unknown thrown value", () => {
    setup()("weird");
    expect(showError).toHaveBeenCalledWith(expect.stringMatching(/something went wrong/i));
    expect(logout).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-020.3: ignores an abort-marked ApiError and a native AbortError", () => {
    const handle = setup();
    handle(new ApiError("Request cancelled.", 0, { aborted: true }));
    handle(Object.assign(new Error("aborted"), { name: "AbortError" }));
    expect(showError).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
  });

  it("returns a stable handler while logout is unchanged", () => {
    const { result, rerender } = renderHook(() => useErrorHandler());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
