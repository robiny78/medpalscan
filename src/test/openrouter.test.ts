import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { aiJson } from "@/lib/ai.server";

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
    [401, "Invalid key", /OpenRouter key/],
    [402, "Insufficient credits", /OpenRouter.*credits/],
    [403, "Permission denied", /OpenRouter declined/],
    [404, "Model unavailable", /OpenRouter model/],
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