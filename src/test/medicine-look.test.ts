import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const query = { update: vi.fn(), delete: vi.fn(), eq: vi.fn() };
  const bucket = { upload: vi.fn(), remove: vi.fn(), createSignedUrl: vi.fn() };
  const calls: string[] = [];
  return { query, bucket, calls };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(() => db.query), storage: { from: vi.fn(() => db.bucket) } },
}));
vi.mock("@/lib/scan-image", () => ({ prepareMedicinePhoto: vi.fn(async () => new Blob(["jpeg"])) }));

import { lookSchema, medicinePhotoPath, removeMedicinePhoto, uploadMedicinePhoto } from "@/lib/medicine-look";
import { deleteMedicine } from "@/lib/cabinet";
import { describeLook, medSpeech, type Medicine } from "@/lib/med-types";

const USER = "6f1c2a4e-1111-4222-8333-444455556666";

beforeEach(() => {
  vi.clearAllMocks();
  db.calls.length = 0;
  db.query.update.mockImplementation(() => { db.calls.push("row update"); return db.query; });
  db.query.delete.mockImplementation(() => { db.calls.push("row delete"); return db.query; });
  db.query.eq.mockResolvedValue({ error: null });
  db.bucket.upload.mockResolvedValue({ error: null });
  db.bucket.remove.mockImplementation(async () => { db.calls.push("photo delete"); return { error: null }; });
});

describe("medicine look details", () => {
  it("stores blank details as empty and trims spacing", () => {
    expect(lookSchema.parse({ package_colour: " Blue ", pill_shape: "", imprint: "  " })).toEqual({ package_colour: "Blue", pill_shape: null, imprint: null });
  });
  it("rejects details longer than 60 characters", () => {
    expect(lookSchema.safeParse({ package_colour: null, pill_shape: null, imprint: "x".repeat(61) }).success).toBe(false);
  });
  it("describes and reads aloud the recorded look", () => {
    const look = { package_colour: "Blue", pill_shape: "Oval", imprint: "P 500" };
    expect(describeLook(look)).toBe('Blue pack · Oval · marked "P 500"');
    expect(describeLook({ package_colour: null, pill_shape: null, imprint: null })).toBeNull();
    const med = { brand_name: "Panadol", generic_name: null, strength: null, treats: null, prescriber: null, dispensed_date: null,
      expiry_date: null, instructions: null, warnings: [], is_antibiotic: false, active_ingredients: [], time_slots: [], ...look } as Medicine;
    expect(medSpeech(med)).toContain('Looks like: Blue pack · Oval · marked "P 500".');
  });
});

describe("medicine photos", () => {
  it("saves photos inside the owner's own folder in the format the database accepts", () => {
    const path = medicinePhotoPath(USER);
    expect(path.startsWith(`${USER}/`)).toBe(true);
    expect(path).toMatch(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/);
  });
  it("discards the uploaded photo if the medicine cannot be updated", async () => {
    db.query.eq.mockResolvedValueOnce({ error: { message: "denied" } });
    await expect(uploadMedicinePhoto(USER, "med-1", new File(["x"], "x.jpg"), null)).rejects.toThrow("denied");
    const uploaded = db.bucket.upload.mock.calls[0]?.[0];
    expect(db.bucket.remove).toHaveBeenCalledWith([uploaded]);
  });
  it("replacing a photo deletes the old one only after the new one is linked", async () => {
    await uploadMedicinePhoto(USER, "med-1", new File(["x"], "x.jpg"), `${USER}/old.jpg`);
    expect(db.calls).toEqual(["row update", "photo delete"]);
    expect(db.bucket.remove).toHaveBeenCalledWith([`${USER}/old.jpg`]);
  });
  it("removing a photo unlinks it before deleting the file", async () => {
    await removeMedicinePhoto("med-1", `${USER}/p.jpg`);
    expect(db.calls).toEqual(["row update", "photo delete"]);
    expect(db.query.update).toHaveBeenCalledWith({ photo_path: null });
  });
  it("deleting a medicine also deletes its photo", async () => {
    await deleteMedicine("med-1", `${USER}/p.jpg`);
    expect(db.calls).toEqual(["row delete", "photo delete"]);
  });
});
