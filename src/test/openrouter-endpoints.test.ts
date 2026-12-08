import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

// Execute the real validated handlers without TanStack's HTTP/RPC wrapper.
// Authentication is not under test here; production middleware is unchanged.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validator: z.ZodType | undefined;
    const builder = {
      middleware: () => builder,
      inputValidator: (schema: z.ZodType) => { validator = schema; return builder; },
      handler: (handler: (input: { data: unknown }) => unknown) =>
        (input: { data: unknown }) => handler({ data: validator?.parse(input.data) ?? input.data }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

import { scanMedicine, checkExpiryOutcome, checkInteractions } from "@/lib/med.functions";

const fetchMock = vi.fn<typeof fetch>();
const medicine = {
  identified: true, category: "western", brand_name: "Panadol", generic_name: "Paracetamol",
  strength: "500 mg", treats: "Pain relief", prescriber: null, dispensed_date: null,
  expiry_date: "2027-12", instructions: "Follow the label", active_ingredients: ["paracetamol"],
  is_antibiotic: false, warnings: ["Ask a pharmacist before combining medicines."], note: null,
};
const cabinetInput = {
  name: "Panadol", generic: "Paracetamol", strength: "500 mg", ingredients: ["paracetamol"],
  expiry_date: "2026-01", days_until_expiry: -300, is_antibiotic: false,
  instructions: "Follow the label", conditions: ["Kidney disease"], condition_notes: null,
};
function completion(output: unknown) {
  return new Response(JSON.stringify({
    id: "endpoint-test", object: "chat.completion", created: 1, model: "google/gemini-2.5-flash",
    choices: [{ index: 0, message: { role: "assistant", content: JSON.stringify(output) }, finish_reason: "stop" }],
  }), { headers: { "Content-Type": "application/json" } });
}
beforeEach(() => {
  vi.stubEnv("OPENROUTER_API_KEY", " test-endpoint-key \n");
  vi.stubEnv("OPENROUTER_MODEL", " ");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("Scan and Cabinet handlers through the OpenRouter SDK", () => {
  it("returns the exact Scan confirmation DTO from an uploaded image", async () => {
    fetchMock.mockResolvedValueOnce(completion({ medicines: [medicine], note: null }));
    await expect(scanMedicine({ data: { imageBase64: "aGVsbG8=", mediaType: "image/jpeg" } }))
      .resolves.toEqual({ medicines: [{ ...medicine, time_slots: [] }], note: null });
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(String(options?.body));
    expect(body.messages[1].content).toContainEqual({
      type: "image_url", image_url: { url: "data:image/jpeg;base64,aGVsbG8=", detail: "high" },
    });
    expect(body.model).toBe("google/gemini-2.5-flash");
  });

  it("returns Cabinet Ask AI's existing expiry schema with saved condition context", async () => {
    const output = {
      risk_level: "moderate", summary: "Do not use expired medicine. Ask your pharmacist.",
      effectiveness: ["Strength may fall."], safety_risks: ["Effects may be unpredictable."],
      illness_impact: ["Tell your pharmacist about kidney disease."], what_to_do: ["Ask for a replacement."],
    };
    fetchMock.mockResolvedValueOnce(completion(output));
    await expect(checkExpiryOutcome({ data: cabinetInput })).resolves.toEqual(output);
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://openrouter.ai/api/v1/chat/completions");
    const headers = new Headers(options?.headers);
    expect(headers.get("Authorization")).toBe("Bearer test-endpoint-key");
    expect(headers.get("HTTP-Referer")).toBe("https://medpalscan.vercel.app");
    expect(headers.get("X-Title")).toBe("MedPalScan");
    const body = JSON.parse(String(options?.body));
    expect(JSON.stringify(body.messages[1])).toContain("Kidney disease");
    expect(body.response_format.json_schema.schema.required).toEqual(Object.keys(output));
  });

  it("keeps the separate pre-save double-dose/interaction result contract", async () => {
    const output = { alerts: [{ severity: "high", medicines: ["Panadol", "Tylenol"],
      message: "Both contain paracetamol. Ask your pharmacist about double-dosing." }] };
    fetchMock.mockResolvedValueOnce(completion(output));
    await expect(checkInteractions({ data: {
      med: { name: "Panadol", ingredients: ["paracetamol"] },
      cabinet: [{ name: "Tylenol", ingredients: ["paracetamol"] }],
    } })).resolves.toEqual(output);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([401, 404])("both handlers return the friendly message for upstream HTTP %i", async (status) => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ error: { message: "Upstream configuration error" } }), { status }));
    const friendly = "The AI service is busy right now. Please try again shortly. Your saved medicines are unchanged.";
    await expect(scanMedicine({ data: { imageBase64: "aGVsbG8=", mediaType: "image/jpeg" } })).rejects.toThrow(friendly);
    await expect(checkExpiryOutcome({ data: cabinetInput })).rejects.toThrow(friendly);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(console.error).toHaveBeenCalledTimes(2);
  });
});