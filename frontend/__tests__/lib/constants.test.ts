/** Constants of design §8.7, each defined once (FE-025, FE-027, FE-030). */
import fs from "fs";
import path from "path";
import {
  CARD_ORDER_SPACING,
  NOTIFICATION_PAGE_SIZE,
  NOTIFICATION_POLL_MS,
  SEARCH_DEBOUNCE_MS,
  WIP_LIMIT,
} from "@/lib/constants";

describe("constants", () => {
  it("have the approved values", () => {
    expect(WIP_LIMIT).toBe(4);
    expect(SEARCH_DEBOUNCE_MS).toBe(300);
    expect(NOTIFICATION_POLL_MS).toBe(30000);
    expect(NOTIFICATION_PAGE_SIZE).toBe(10);
    expect(CARD_ORDER_SPACING).toBe(1024);
  });

  it("are each declared exactly once in lib/constants.ts", () => {
    const source = fs.readFileSync(path.join(__dirname, "..", "..", "lib", "constants.ts"), "utf8");
    for (const name of [
      "WIP_LIMIT",
      "SEARCH_DEBOUNCE_MS",
      "NOTIFICATION_POLL_MS",
      "NOTIFICATION_PAGE_SIZE",
      "CARD_ORDER_SPACING",
    ]) {
      expect(source.match(new RegExp(`export const ${name}\\b`, "g"))).toHaveLength(1);
    }
  });
});
