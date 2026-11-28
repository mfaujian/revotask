/** Shared due-date display (AC-FR-FE-021.2, FE-042, design §8.11): browser-local rendering of a UTC instant. */
import { TextDecoder, TextEncoder } from "node:util";
import { act, render, screen } from "@testing-library/react";
import DueDate, { formatDueDate } from "@/components/DueDate";

const plain = (text: string) => text.replace(/\s/g, " ");
const inZone = (value: string, timeZone: string) =>
  plain(formatDueDate(value, { timeZone, locale: "en-US" }));

describe("formatDueDate", () => {
  it.each([
    ["UTC", "Jun 1, 2025, 5:00 PM"],
    ["Asia/Jakarta", "Jun 2, 2025, 12:00 AM"],
    ["America/Los_Angeles", "Jun 1, 2025, 10:00 AM"],
  ])("shows the same instant in %s local time", (zone, expected) => {
    expect(inZone("2025-06-01T17:00:00+00:00", zone)).toBe(expected);
  });

  it.each([
    ["east of UTC, before midnight", "2025-06-01T16:59:00Z", "Asia/Jakarta", "Jun 1, 2025, 11:59 PM"],
    ["west of UTC, before midnight", "2025-06-01T06:59:00Z", "America/Los_Angeles", "May 31, 2025, 11:59 PM"],
    ["west of UTC, at midnight", "2025-06-01T07:00:00Z", "America/Los_Angeles", "Jun 1, 2025, 12:00 AM"],
    ["across a year", "2025-12-31T20:00:00Z", "Asia/Jakarta", "Jan 1, 2026, 3:00 AM"],
    ["before a daylight-saving jump", "2025-03-09T09:59:00Z", "America/Los_Angeles", "Mar 9, 2025, 1:59 AM"],
    ["after a daylight-saving jump", "2025-03-09T10:00:00Z", "America/Los_Angeles", "Mar 9, 2025, 3:00 AM"],
  ])("handles a boundary: %s", (_label, value, zone, expected) => {
    expect(inZone(value, zone)).toBe(expected);
  });

  it("treats equivalent offsets as the same instant", () => {
    expect(inZone("2025-06-02T00:00:00+07:00", "UTC")).toBe(inZone("2025-06-01T17:00:00Z", "UTC"));
  });

  it.each(["Asia/Jakarta", "America/Los_Angeles", "Pacific/Kiritimati", "Pacific/Pago_Pago"])(
    "never shifts a bare calendar date in %s",
    (zone) => {
      expect(inZone("2025-06-01", zone)).toBe("Jun 1, 2025");
    },
  );

  it("returns an unreadable value unchanged", () => {
    expect(formatDueDate("not a date")).toBe("not a date");
  });
});

describe("DueDate", () => {
  const value = "2025-06-01T17:00:00+00:00";

  it("shows the runtime's local time in the browser and keeps the instant in dateTime", () => {
    render(<DueDate value={value} />);
    const time = screen.getByText(formatDueDate(value), { normalizer: (text) => text });
    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("dateTime", value);
  });

  it("server-renders labelled UTC, hydrates without a mismatch, then switches to local time", async () => {
    // jsdom lacks these Node globals, which the React server renderer needs.
    Object.assign(globalThis, { TextEncoder, TextDecoder });
    const { MessageChannel } = jest.requireActual<typeof import("node:worker_threads")>("node:worker_threads");
    const channels: InstanceType<typeof MessageChannel>[] = [];
    Object.assign(globalThis, {
      MessageChannel: class extends MessageChannel {
        constructor() {
          super();
          channels.push(this);
        }
      },
    });
    const { renderToString } = jest.requireActual<typeof import("react-dom/server")>("react-dom/server");
    const { hydrateRoot } = jest.requireActual<typeof import("react-dom/client")>("react-dom/client");

    const html = renderToString(<DueDate value={value} />);
    expect(plain(html)).toContain("Jun 1, 2025, 5:00 PM UTC");

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    const recoverable: unknown[] = [];
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, <DueDate value={value} />, {
        onRecoverableError: (error) => recoverable.push(error),
      });
    });

    expect(recoverable).toEqual([]);
    expect(consoleError).not.toHaveBeenCalled();
    expect(container.textContent).toBe(formatDueDate(value));

    act(() => root.unmount());
    container.remove();
    consoleError.mockRestore();
    channels.forEach((channel) => {
      channel.port1.close();
      channel.port2.close();
    });
  });
});
