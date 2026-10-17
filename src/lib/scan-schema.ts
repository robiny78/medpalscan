import { z } from "zod";

// Required-but-nullable fields keep unreadable label details unknown.
export const scanSchema = z.object({
  medicines: z.array(z.object({
    identified: z.boolean(),
    brand_name: z.string().nullable(),
    generic_name: z.string().nullable(),
    strength: z.string().nullable(),
    treats: z.string().nullable(),
    prescriber: z.string().nullable(),
    dispensed_date: z.string().nullable(),
    expiry_date: z.string().nullable(),
    instructions: z.string().nullable(),
    active_ingredients: z.array(z.string()),
    is_antibiotic: z.boolean(),
    warnings: z.array(z.string()),
    note: z.string().nullable(),
  }).strict()),
  note: z.string().nullable(),
}).strict();