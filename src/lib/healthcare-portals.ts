import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const portalSchema = z.object({
  name: z.string().trim().min(1, "Enter the institution name.").max(100, "Keep the name under 100 characters."),
  url: z.string().trim().refine((value) => !value.startsWith("//"), "Enter the full website address.").transform((value) => /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`)
    .pipe(z.string().max(2048, "This website address is too long.").url("Enter a valid website address."))
    .refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password && url.hostname.includes(".");
      } catch { return false; }
    }, "Use a secure https website address without login details.")
    .transform((value) => new URL(value).href),
});

export async function loadHealthcarePortals(userId: string) {
  const { data, error } = await supabase.from("healthcare_portals").select("id,name,url").eq("user_id", userId).order("created_at");
  if (error) throw new Error("Your saved portals could not be loaded. Please try again.");
  return data;
}

export async function addHealthcarePortal(raw: { name: string; url: string }, userId: string) {
  const portal = portalSchema.parse(raw);
  const { error } = await supabase.from("healthcare_portals").insert({ ...portal, user_id: userId });
  if (error) throw new Error(error.code === "23505" ? "This website is already in your portals." : "The portal could not be saved. Please try again.");
}

export async function removeHealthcarePortal(id: string, userId: string) {
  const { error } = await supabase.from("healthcare_portals").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error("The portal could not be removed. Please try again.");
}