/**
 * Back and Forward reuse the cached server render. Mounting the same server snapshot a second
 * time must fetch the page again, so that saved changes do not seem to disappear.
 */
import { StrictMode } from "react";
import { render } from "@testing-library/react";
import RefreshOnRestore from "@/components/RefreshOnRestore";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

describe("RefreshOnRestore", () => {
  beforeEach(() => jest.clearAllMocks());

  it("does nothing on the first mount of a snapshot, also in Strict Mode", () => {
    render(<RefreshOnRestore snapshotId="first-mount" />, { wrapper: StrictMode });
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("refreshes once when a snapshot that was already shown is mounted again", () => {
    render(<RefreshOnRestore snapshotId="restored" />).unmount();
    const restored = render(<RefreshOnRestore snapshotId="restored" />);
    restored.rerender(<RefreshOnRestore snapshotId="restored" />);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh again when the refresh delivers a new snapshot", () => {
    render(<RefreshOnRestore snapshotId="old" />).unmount();
    const view = render(<RefreshOnRestore snapshotId="old" />);
    view.rerender(<RefreshOnRestore snapshotId="new" />);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});
