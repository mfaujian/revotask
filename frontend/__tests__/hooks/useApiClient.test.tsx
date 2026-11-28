/** T-WEB-03: useApiClient binds the token from useAuth() (design §4.2, §8.6). */
import { renderHook } from "@testing-library/react";
import { apiClient } from "@/lib/apiClient";
import { useApiClient } from "@/hooks/useApiClient";

let mockToken: string | null = "tok-1";

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: mockToken }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

describe("useApiClient", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockToken = "tok-1";
  });

  it("passes the context token on every method", async () => {
    const api = renderHook(() => useApiClient()).result.current;
    const controller = new AbortController();
    await api.get("/boards", { signal: controller.signal });
    await api.post("/boards", { name: "A" });
    await api.patch("/cards/1", { title: "B" });
    await api.delete("/cards/1");
    expect(apiClient.get).toHaveBeenCalledWith("/boards", { signal: controller.signal, token: "tok-1" });
    expect(apiClient.post).toHaveBeenCalledWith("/boards", { name: "A" }, { token: "tok-1" });
    expect(apiClient.patch).toHaveBeenCalledWith("/cards/1", { title: "B" }, { token: "tok-1" });
    expect(apiClient.delete).toHaveBeenCalledWith("/cards/1", { token: "tok-1" });
  });

  it("follows a token change", async () => {
    const { result, rerender } = renderHook(() => useApiClient());
    mockToken = "tok-2";
    rerender();
    await result.current.get("/boards");
    expect(apiClient.get).toHaveBeenCalledWith("/boards", { token: "tok-2" });
  });
});
