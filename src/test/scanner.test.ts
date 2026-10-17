import { describe, expect, it, vi, afterEach } from "vitest";
import { resizeImage, scanDimensions } from "@/lib/scan-image";
import { scanSchema } from "@/lib/scan-schema";

afterEach(() => vi.restoreAllMocks());

describe("Photo preparation", () => {
  it("keeps more detail for several labels without upscaling", () => {
    expect(scanDimensions(4032, 3024)).toEqual({ width: 2400, height: 1800 });
    expect(scanDimensions(900, 1600)).toEqual({ width: 900, height: 1600 });
  });
  it("releases the decoded photo even when canvas preparation fails", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 100, height: 100, close }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    await expect(resizeImage(new File(["photo"], "photo.jpg"))).rejects.toThrow("prepared");
    expect(close).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

describe("Medicine scan validation", () => {
  const medicine = { identified: true, brand_name: "Panadol", generic_name: "paracetamol", strength: null, treats: "Pain relief", prescriber: null, dispensed_date: null, expiry_date: null, instructions: null, active_ingredients: ["paracetamol"], is_antibiotic: false, warnings: [], note: null };
  it("accepts several medicines with unknown printed details", () => {
    const result = scanSchema.parse({ medicines: [medicine, { ...medicine, brand_name: "Tylenol" }], note: null });
    expect(result.medicines).toHaveLength(2);
    expect(result.medicines[0]?.strength).toBeNull();
  });
  it("rejects incomplete analysis rather than silently treating it as no medicine", () => {
    expect(scanSchema.safeParse({ note: null }).success).toBe(false);
    expect(scanSchema.safeParse({ medicines: [{ brand_name: "Panadol" }], note: null }).success).toBe(false);
  });
});