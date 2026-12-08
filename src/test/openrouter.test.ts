import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { aiJson } from "@/lib/ai.server";
import { scanSchema, scanResults } from "@/lib/scan-schema";

const schema = z.object({ name: z.string() });
const input = [{ role: "user" as const, content: "Panadol" }];
const fetchMock = vi.fn<typeof fetch>();

function completion(content: string | null, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({
    id: "test-completion", object: "chat.completion", created: 1,
    model: "google/gemini-2.5-flash",
    choices: [{ index: 0, message: { role: "assistant", content, ...extra }, finish_reason: "stop" }],
    usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
  }), { headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-openrouter-key");
  vi.stubEnv("OPENROUTER_MODEL", "google/gemini-2.5-flash");
  vi.stubEnv("GEMINI_API_KEY", "stale-google-key");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("OpenRouter real SDK request and response contract", () => {
  it("uses Chat Completions with the selected model, private header and validated output", async () => {
    fetchMock.mockResolvedValueOnce(completion('{"name":"Paracetamol"}'));
    await expect(aiJson("Read the label", [{ role: "user", content: "Panadol" }], schema))
      .resolves.toEqual({ name: "Paracetamol" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(new Headers(options?.headers).get("Authorization")).toBe("Bearer test-openrouter-key");
    const headers = new Headers(options?.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("HTTP-Referer")).toBe("https://medpalscan.vercel.app");
    expect(headers.get("X-Title")).toBe("MedPalScan");
    const body = JSON.parse(String(options?.body));
    expect(body).toMatchObject({ model: "google/gemini-2.5-flash", max_tokens: 4000 });
    expect(body.stream ?? false).toBe(false);
    expect(body.response_format.type).toBe("json_schema");
    expect(body.messages[0]).toMatchObject({ role: "system", content: "Read the label\nAlways answer in JSON." });
  });

  it("sends the existing scanner image-file format as an OpenRouter image", async () => {
    fetchMock.mockResolvedValueOnce(completion('{"name":"Paracetamol"}'));
    await aiJson("Read photo", [{ role: "user", content: [
      { type: "file", data: "aGVsbG8=", mediaType: "image/jpeg" },
      { type: "text", text: "Identify this label" },
    ] }], schema);
    const [, options] = fetchMock.mock.calls[0] ?? [];
    const body = JSON.parse(String(options?.body));
    expect(body.messages[1].content).toContainEqual({ type: "image_url", image_url: { url: "data:image/jpeg;base64,aGVsbG8=" } });
  });

  it("supports the symptom and interaction text-JSON path without a schema", async () => {
    fetchMock.mockResolvedValueOnce(completion('{"summary":"Ask your doctor"}'));
    await expect(aiJson("Informational only", [{ role: "user", content: "Headache" }]))
      .resolves.toEqual({ summary: "Ask your doctor" });
  });

  it.each([undefined, "", " \n\t "])("trims the key and defaults an empty model (%s) at request time", async (model) => {
    vi.stubEnv("OPENROUTER_API_KEY", " \n test-openrouter-key \t ");
    vi.stubEnv("OPENROUTER_MODEL", model);
    fetchMock.mockResolvedValueOnce(completion('{"name":"Paracetamol"}'));
    await aiJson("Read label", input, schema);
    const [, options] = fetchMock.mock.calls[0] ?? [];
    expect(new Headers(options?.headers).get("Authorization")).toBe("Bearer test-openrouter-key");
    expect(JSON.parse(String(options?.body)).model).toBe("google/gemini-2.5-flash");
  });

  it("preserves every scanner field and the multi-medicine structured schema", async () => {
    const medicine = {
      identified: true, category: "western", brand_name: "Panadol", generic_name: "Paracetamol",
      strength: "500 mg", treats: "Pain relief", prescriber: null, dispensed_date: "2026-12-01",
      expiry_date: "2027-12", instructions: "Follow the printed label", active_ingredients: ["paracetamol"],
      is_antibiotic: false, warnings: ["Do not double-dose with another paracetamol product. Ask your pharmacist."], note: null,
    };
    const result = { medicines: [medicine], note: null };
    fetchMock.mockResolvedValueOnce(completion(JSON.stringify(result)));
    const output = await aiJson("Read photo", [{ role: "user", content: [
      { type: "file", data: "aGVsbG8=", mediaType: "image/png" },
      { type: "text", text: "Identify every medicine" },
    ] }], scanSchema);
    expect(output).toEqual(result);
    expect(scanResults(output)).toEqual([{ ...medicine, time_slots: [] }]);
    const [, options] = fetchMock.mock.calls[0] ?? [];
    const body = JSON.parse(String(options?.body));
    expect(body.messages[1].content).toContainEqual({ type: "image_url", image_url: { url: "data:image/png;base64,aGVsbG8=" } });
    expect(body.response_format.json_schema.schema.properties.medicines.items.required)
      .toEqual(expect.arrayContaining(Object.keys(medicine)));
    expect(body.response_format.json_schema.schema.properties.medicines.items.additionalProperties).toBe(false);
  });

  it.each([401, 404])("logs the exact HTTP %i upstream message but returns only the friendly error", async (status) => {
    const message = "Requested model not found for this account";
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { message, code: status } }), { status }));
    await expect(aiJson("Private label", input, schema)).rejects.toThrow(
      "The AI service is busy right now. Please try again shortly. Your saved medicines are unchanged.",
    );
    expect(console.error).toHaveBeenCalledWith("OpenRouter call failed", {
      model: "google/gemini-2.5-flash", status, upstreamMessage: message,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("redacts an API key echoed in an upstream error without logging other response fields", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      error: { message: "Invalid Bearer test-openrouter-key or sk-or-v1-anothersecret", prompt: "private health data" },
    }), { status: 401 }));
    await expect(aiJson("Read label", input, schema)).rejects.toThrow("busy");
    expect(console.error).toHaveBeenCalledWith("OpenRouter call failed", {
      model: "google/gemini-2.5-flash", status: 401,
      upstreamMessage: "Invalid Bearer [REDACTED] or [REDACTED]",
    });
  });

  it("rejects malformed structured medical output without replay", async () => {
    fetchMock.mockResolvedValue(completion('{"name":12}'));
    await expect(aiJson("Read label", input, schema)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a safety refusal without replay or provider switching", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      id: "test", object: "chat.completion", created: 1, model: "test",
      choices: [{ index: 0, message: { role: "assistant", content: null, refusal: "Cannot help" }, finish_reason: "content_filter" }],
    }), { headers: { "Content-Type": "application/json" } }));
    await expect(aiJson("Read label", input, schema)).rejects.toThrow("declined");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    [401, "Invalid key", /busy/],
    [402, "Insufficient credits", /OpenRouter.*credits/],
    [403, "Permission denied", /OpenRouter declined/],
    [404, "Model unavailable", /busy/],
    [429, "Too many requests", /wait a minute/],
    [503, "Provider overloaded", /busy/],
  ])("maps HTTP %i safely and makes only one request", async (status, message, expected) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message } }), {
      status: Number(status), headers: { "Content-Type": "application/json" },
    }));
    await expect(aiJson("Read label", input, schema)).rejects.toThrow(expected);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not replay an unknown network outcome", async () => {
    fetchMock.mockRejectedValue(new Error("Disconnected"));
    await expect(aiJson("Read label", input, schema)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});