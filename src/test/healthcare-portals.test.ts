import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { portalSchema } from "@/lib/healthcare-portals";

describe("personal healthcare portal validation", () => {
  it("accepts an institution name and secure website", () => {
    expect(portalSchema.parse({ name: "  My clinic  ", url: "https://clinic.example/appointments" })).toEqual({ name: "My clinic", url: "https://clinic.example/appointments" });
  });
  it("adds https to a pasted website without a scheme", () => {
    expect(portalSchema.parse({ name: "Clinic", url: "clinic.example" }).url).toBe("https://clinic.example/");
  });
  it("rejects executable, insecure and malformed links", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,test", "http://clinic.example", "not a website", "https://", "//clinic.example"]) {
      expect(portalSchema.safeParse({ name: "Clinic", url }).success).toBe(false);
    }
  });
  it("never accepts credentials in a portal link", () => {
    expect(portalSchema.safeParse({ name: "Clinic", url: "https://username:password@clinic.example" }).success).toBe(false);
  });
  it("requires a nonempty institution name", () => {
    expect(portalSchema.safeParse({ name: "  ", url: "https://clinic.example" }).success).toBe(false);
  });
});