import { describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_MODEL, selectAiRoute, selectMapsRoute } from "@/lib/hosting-config";

describe("AI route selection", () => {
  it("keeps the Lovable gateway when only LOVABLE_API_KEY is set (Lovable hosting)", () => {
    expect(selectAiRoute({ LOVABLE_API_KEY: "lov" })).toEqual({ kind: "lovable", apiKey: "lov" });
  });

  it("uses Gemini directly when GOOGLE_GENERATIVE_AI_API_KEY is set (Vercel)", () => {
    expect(selectAiRoute({ GOOGLE_GENERATIVE_AI_API_KEY: "g" })).toEqual({ kind: "gemini", apiKey: "g", model: DEFAULT_GEMINI_MODEL });
  });

  it("accepts GEMINI_API_KEY and a GEMINI_MODEL override", () => {
    expect(selectAiRoute({ GEMINI_API_KEY: "g", GEMINI_MODEL: "gemini-3-flash-preview" })).toEqual({
      kind: "gemini",
      apiKey: "g",
      model: "gemini-3-flash-preview",
    });
  });

  it("reports not configured when no key is set", () => {
    expect(selectAiRoute({ GOOGLE_GENERATIVE_AI_API_KEY: "  " })).toEqual({ kind: "none" });
  });
});

describe("Maps route selection", () => {
  it("uses the Lovable connector when both keys exist", () => {
    expect(selectMapsRoute({ LOVABLE_API_KEY: "lov", GOOGLE_MAPS_API_KEY: "m" }).kind).toBe("lovable");
  });

  it("calls Google directly when only GOOGLE_MAPS_API_KEY exists", () => {
    expect(selectMapsRoute({ GOOGLE_MAPS_API_KEY: "m" })).toEqual({ kind: "direct", mapsKey: "m" });
  });

  it("is not configured without a maps key", () => {
    expect(selectMapsRoute({ LOVABLE_API_KEY: "lov" }).kind).toBe("none");
  });
});
