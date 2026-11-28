/**
 * T-WEB-12: useNotifications (design §8.13, FE-030, FE-031, AC-FR-NTF-005.1 to .5, AC-FR-NTF-006.6,
 * AC-FR-FE-017.3, AC-NFR-REL-003.2).
 */
import { act, renderHook } from "@testing-library/react";
import { useNotifications } from "@/hooks/useNotifications";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { Notification, NotificationPage } from "@/types/api";

let mockToken: string | null = "tok";
const mockLogout = jest.fn();
const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };

jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: mockToken, logout: mockLogout }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn() }));

function item(id: string, isRead = false): Notification {
  return {
    id,
    type: "comment_added",
    message: `Message ${id}`,
    card_id: "k1",
    board_id: "b1",
    is_read: isRead,
    created_at: "2025-01-01T00:00:00+00:00",
  };
}

function pageOf(unread: number, items: Notification[] = [item("n1")]): NotificationPage {
  return { items, page: 1, per_page: 10, has_next: false, unread_count: unread };
}

const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

describe("useNotifications", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockToken = "tok";
    mockApi.get.mockResolvedValue(pageOf(27));
  });
  afterEach(() => jest.useRealTimers());

  it("AC-FR-NTF-005.1: requests the first page at mount and once more after each 30 000 ms", async () => {
    renderHook(() => useNotifications());
    await advance(0);
    expect(mockApi.get).toHaveBeenCalledTimes(1);
    expect(mockApi.get).toHaveBeenCalledWith("/notifications?page=1&per_page=10", {
      signal: expect.any(AbortSignal),
    });
    await advance(29_999);
    expect(mockApi.get).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(mockApi.get).toHaveBeenCalledTimes(2);
    await advance(30_000);
    expect(mockApi.get).toHaveBeenCalledTimes(3);
  });

  it("AC-FR-NTF-005.2: starts no overlapping request while one is in flight", async () => {
    let finish!: (value: NotificationPage) => void;
    mockApi.get.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    renderHook(() => useNotifications());
    await advance(90_000);
    expect(mockApi.get).toHaveBeenCalledTimes(1);

    await act(async () => finish(pageOf(1)));
    await advance(30_000);
    expect(mockApi.get).toHaveBeenCalledTimes(2);
  });

  it.each(["unmount", "logout"])("AC-FR-NTF-005.3: %s clears the interval and aborts the request", async (how) => {
    mockApi.get.mockReturnValue(new Promise(() => undefined));
    const hook = renderHook(() => useNotifications());
    await advance(0);
    const { signal } = mockApi.get.mock.calls[0][1] as { signal: AbortSignal };
    expect(signal.aborted).toBe(false);

    if (how === "unmount") {
      hook.unmount();
    } else {
      mockToken = null;
      hook.rerender();
    }
    expect(signal.aborted).toBe(true);
    await advance(120_000);
    expect(mockApi.get).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it("AC-FR-NTF-005.4, AC-NFR-REL-003.2: failed polls keep the list and count and report only once", async () => {
    const { result } = renderHook(() => useNotifications());
    await advance(0);
    mockApi.get.mockRejectedValue(new ApiError("Internal server error", 500));
    await advance(150_000);

    expect(mockApi.get).toHaveBeenCalledTimes(6);
    expect(showError).toHaveBeenCalledTimes(1);
    expect(showError).toHaveBeenCalledWith("Internal server error");
    expect(result.current.unreadCount).toBe(27);
    expect(result.current.notifications).toEqual([item("n1")]);
  });

  it("AC-FR-NTF-005.4: a new failure after a recovery is reported again", async () => {
    mockApi.get
      .mockRejectedValueOnce(new ApiError("Down", 500))
      .mockResolvedValueOnce(pageOf(1))
      .mockRejectedValue(new ApiError("Down", 500));
    renderHook(() => useNotifications());
    await advance(90_000);
    expect(showError).toHaveBeenCalledTimes(2);
  });

  it("FE-019: a 401 poll goes to useErrorHandler, which logs out", async () => {
    mockApi.get.mockRejectedValue(new ApiError("Token has expired", 401));
    renderHook(() => useNotifications());
    await advance(0);
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it("AC-FR-NTF-005.5: each successful poll replaces the list and the count with server values", async () => {
    mockApi.get.mockResolvedValueOnce(pageOf(27)).mockResolvedValueOnce(pageOf(2, [item("n2", true)]));
    const { result } = renderHook(() => useNotifications());
    expect(result.current.unreadCount).toBeNull();
    await advance(0);
    expect(result.current.unreadCount).toBe(27);
    await advance(30_000);
    expect(result.current.unreadCount).toBe(2);
    expect(result.current.notifications).toEqual([item("n2", true)]);
  });

  it("AC-FR-NTF-006.6: marks as read optimistically with one R22 request", async () => {
    mockApi.patch.mockReturnValue(new Promise(() => undefined));
    const { result } = renderHook(() => useNotifications());
    await advance(0);
    act(() => void result.current.markAsRead("n1"));

    expect(result.current.unreadCount).toBe(26);
    expect(result.current.notifications?.[0].is_read).toBe(true);
    expect(mockApi.patch).toHaveBeenCalledTimes(1);
    expect(mockApi.patch).toHaveBeenCalledWith("/notifications/n1/read", undefined, {
      signal: expect.any(AbortSignal),
    });

    await act(async () => result.current.markAsRead("n1"));
    expect(mockApi.patch).toHaveBeenCalledTimes(1);
    expect(result.current.unreadCount).toBe(26);
  });

  it("AC-FR-NTF-006.6: restores the item and the count when R22 fails", async () => {
    mockApi.patch.mockRejectedValue(new ApiError("Not allowed", 403));
    const { result } = renderHook(() => useNotifications());
    await advance(0);
    await act(async () => result.current.markAsRead("n1"));

    expect(result.current.unreadCount).toBe(27);
    expect(result.current.notifications?.[0].is_read).toBe(false);
    expect(showError).toHaveBeenCalledWith("Not allowed");
  });

  it("FE-031: a late R22 failure does not overwrite a newer server count", async () => {
    let fail!: (error: unknown) => void;
    mockApi.patch.mockReturnValue(new Promise((_resolve, reject) => (fail = reject)));
    mockApi.get.mockResolvedValueOnce(pageOf(27)).mockResolvedValueOnce(pageOf(30));
    const { result } = renderHook(() => useNotifications());
    await advance(0);
    act(() => void result.current.markAsRead("n1"));
    await advance(30_000);
    await act(async () => fail(new ApiError("Down", 500)));

    expect(result.current.unreadCount).toBe(30);
  });
});
