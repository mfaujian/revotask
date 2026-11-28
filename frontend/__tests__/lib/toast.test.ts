/** Covers AC-FR-FE-018.7 (toast wrappers over react-hot-toast). */
import fs from "fs";
import path from "path";
import toast from "react-hot-toast";
import { dismissToast, showError, showLoading, showSuccess } from "@/lib/toast";

jest.mock("react-hot-toast", () => ({
  __esModule: true,
  default: {
    success: jest.fn(() => "s1"),
    error: jest.fn(() => "e1"),
    loading: jest.fn(() => "l1"),
    dismiss: jest.fn(),
  },
}));

describe("toast wrappers", () => {
  beforeEach(() => jest.clearAllMocks());

  it("AC-FR-FE-018.7: showSuccess, showError and showLoading delegate to react-hot-toast and return the id", () => {
    expect(showSuccess("Saved")).toBe("s1");
    expect(showError("Failed")).toBe("e1");
    expect(showLoading("Saving")).toBe("l1");
    expect(toast.success).toHaveBeenCalledWith("Saved", { id: undefined });
    expect(toast.error).toHaveBeenCalledWith("Failed", { id: undefined });
    expect(toast.loading).toHaveBeenCalledWith("Saving", { id: undefined });
  });

  it("replaces a loading toast by reusing its id", () => {
    showSuccess("Done", { id: "l1" });
    expect(toast.success).toHaveBeenCalledWith("Done", { id: "l1" });
  });

  it("dismissToast dismisses by id", () => {
    dismissToast("l1");
    expect(toast.dismiss).toHaveBeenCalledWith("l1");
  });

  it("AC-FR-FE-018.7: lib/toast.ts is the only non-test source module importing react-hot-toast under lib/", () => {
    const libDir = path.join(__dirname, "..", "..", "lib");
    for (const file of fs.readdirSync(libDir).filter((name) => name.endsWith(".ts"))) {
      const source = fs.readFileSync(path.join(libDir, file), "utf8");
      const imports = /from\s+["']react-hot-toast["']/.test(source);
      expect(imports).toBe(file === "toast.ts");
    }
  });
});
