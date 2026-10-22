import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { prepareMedicinePhoto } from "./scan-image";

export const MEDICINE_PHOTO_BUCKET = "medicine-photos";

export const PACKAGE_COLOURS = [
  "White", "Cream", "Yellow", "Orange", "Red", "Pink", "Purple", "Blue",
  "Green", "Brown", "Grey", "Black", "Silver", "Clear", "Multicoloured",
] as const;

export const PILL_SHAPES = [
  "Round", "Oval", "Oblong", "Capsule", "Square", "Triangle", "Diamond",
  "Liquid", "Cream / ointment", "Powder / sachet", "Other",
] as const;

const lookField = z.string().trim().max(60, "Please keep each detail under 60 characters.")
  .transform((v) => v || null).nullable();

export const lookSchema = z.object({ package_colour: lookField, pill_shape: lookField, imprint: lookField });
export type MedicineLook = z.infer<typeof lookSchema>;

/** Photos live in the owner's own folder, which the storage rules require. */
export function medicinePhotoPath(userId: string, photoId: string = crypto.randomUUID()) {
  return `${userId}/${photoId}.jpg`;
}

export async function updateMedicineLook(id: string, input: { package_colour: string | null; pill_shape: string | null; imprint: string | null }) {
  const look = lookSchema.parse(input);
  const { error } = await supabase.from("medicines").update(look).eq("id", id);
  if (error) throw new Error(error.message);
  return look;
}

export async function uploadMedicinePhoto(userId: string, medicineId: string, file: File, oldPath: string | null | undefined) {
  const blob = await prepareMedicinePhoto(file);
  const path = medicinePhotoPath(userId);
  const bucket = supabase.storage.from(MEDICINE_PHOTO_BUCKET);
  const up = await bucket.upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (up.error) throw new Error(up.error.message);
  const { error } = await supabase.from("medicines").update({ photo_path: path }).eq("id", medicineId);
  if (error) {
    await bucket.remove([path]);
    throw new Error(error.message);
  }
  if (oldPath) await bucket.remove([oldPath]);
  return path;
}

export async function removeMedicinePhoto(medicineId: string, path: string) {
  // Clear the link first so the medicine never points at a missing photo.
  const { error } = await supabase.from("medicines").update({ photo_path: null }).eq("id", medicineId);
  if (error) throw new Error(error.message);
  await supabase.storage.from(MEDICINE_PHOTO_BUCKET).remove([path]);
}

export async function medicinePhotoUrl(path: string) {
  const { data, error } = await supabase.storage.from(MEDICINE_PHOTO_BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw new Error(error?.message ?? "Photo unavailable");
  return data.signedUrl;
}
