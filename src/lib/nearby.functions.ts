import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CARE_FILTER_IDS, type LatLng, type NearbyPlace } from "./nearby-care";
import { geocodeArea, searchNearbyCare } from "./nearby.server";

const originSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

// Coordinates are used for this one search only and never stored.
export const findNearbyCare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ kind: z.enum(CARE_FILTER_IDS), origin: originSchema }).parse(input))
  .handler(async ({ data }): Promise<{ places: NearbyPlace[]; error: string | null }> => {
    try {
      return { places: await searchNearbyCare(data.kind, data.origin), error: null };
    } catch (error) {
      return { places: [], error: (error as Error).message };
    }
  });

export const lookUpArea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ area: z.string().trim().min(2).max(120) }).parse(input))
  .handler(async ({ data }): Promise<{ origin: LatLng | null; label: string | null; error: string | null }> => {
    try {
      const found = await geocodeArea(data.area);
      if (!found) return { origin: null, label: null, error: "We could not find that place. Try a postal code or a town name." };
      return { origin: found.origin, label: found.label, error: null };
    } catch (error) {
      return { origin: null, label: null, error: (error as Error).message };
    }
  });
