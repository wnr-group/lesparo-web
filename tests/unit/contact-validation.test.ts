import { describe, expect, it } from "vitest";
import { mobileField, pinField } from "@/lib/validation/contact";

describe("mobile number", () => {
  it.each(["9876543210", "98765 43210", "+91 98765-43210", "919876543210", "09876543210"])("accepts %s", (v) => {
    expect(mobileField.parse(v)).toBe("9876543210");
  });
  it.each(["", "12345", "1234567890", "98765432101", "abcdefghij", "+1 98765 43210", "9876-abc-210"])("rejects %s", (v) => {
    expect(mobileField.safeParse(v).success).toBe(false);
  });
});

describe("PIN code", () => {
  it.each(["638001", "638 001"])("accepts %s", (v) => {
    expect(pinField.parse(v)).toBe("638001");
  });
  it.each(["", "63800", "6380011", "038001", "ABC123", "638-001"])("rejects %s", (v) => {
    expect(pinField.safeParse(v).success).toBe(false);
  });
});
