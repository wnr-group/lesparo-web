import { describe, expect, it } from "vitest";
import { orderSchema } from "@/lib/validation/order";

const gst = (gstNumber?: string) => orderSchema.shape.gstNumber.safeParse(gstNumber);

describe("GST number at checkout", () => {
  it("is optional", () => {
    expect(gst(undefined)).toMatchObject({ success: true });
    expect(gst("  ").data).toBeUndefined();
  });
  it("accepts a GSTIN and saves it in capitals", () => {
    expect(gst("33abcde1234f1z7").data).toBe("33ABCDE1234F1Z7");
  });
  it("rejects a wrong check character", () => {
    expect(gst("33AQUPS4068G1ZB").success).toBe(true);
    expect(gst("33ABCDE1234F1Z5").success).toBe(false);
  });
  it("rejects a wrong format", () => {
    for (const bad of ["33ABCDE1234F1Z", "ABCDE1234F1Z533", "33ABCDE1234F1X5"]) expect(gst(bad).success).toBe(false);
  });
});
