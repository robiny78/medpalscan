import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const mocks = vi.hoisted(() => ({ generate: vi.fn(), stream: vi.fn(), google: vi.fn((model: string) => model) }));
vi.mock("ai", () => ({
  Output: { object: vi.fn((value) => value) },
  generateText: mocks.generate,
  streamText: mocks.stream,
}));
vi.mock("@ai-sdk/google", () => ({ createGoogleGenerativeAI: () => mocks.google }));
vi.mock("@ai-sdk/openai", () => ({ createOpenAI: () => ({ responses: (model: string) => model }) }));
import { aiJson } from "@/lib/ai.server";

const schema = z.object({ name: z.string() });
const success = { text: '{"name":"Paracetamol"}', output: { name: "Paracetamol" }, finishReason: "stop" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.google.mockImplementation((model: string) => model);
  vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("direct Gemini failover", () => {
  it("accepts validated structured output even when response text is empty", async () => {
    mocks.generate.mockResolvedValueOnce({ ...success, text: "" });
    await expect(aiJson("Read label", [], schema)).resolves.toEqual({ name: "Paracetamol" });
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.stream).not.toHaveBeenCalled();
  });

  it("rejects malformed structured output with empty text without switching models", async () => {
    mocks.generate.mockResolvedValue({ ...success, text: "", output: { name: 12 } });
    await expect(aiJson("Read label", [], schema)).rejects.toThrow();
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it("recovers when structured output is absent even if text is present", async () => {
    mocks.generate.mockResolvedValueOnce({ ...success, output: undefined }).mockResolvedValueOnce(success);
    await expect(aiJson("Read label", [], schema)).resolves.toEqual(success.output);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
  });

  it("still requires response text when no schema is supplied", async () => {
    mocks.generate.mockResolvedValueOnce({ ...success, text: "" }).mockResolvedValueOnce(success);
    await expect(aiJson("Read label", [])).resolves.toEqual(success.output);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
  });

  it("uses non-streaming JSON and moves to a different model after high demand", async () => {
    mocks.generate.mockRejectedValueOnce({ statusCode: 503, message: "This model is currently experiencing high demand" }).mockResolvedValueOnce(success);
    await expect(aiJson("Read label", [], schema)).resolves.toEqual({ name: "Paracetamol" });
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    const models = mocks.generate.mock.calls.map(([options]) => options.model);
    expect(models[0]).toBe("gemini-2.5-flash");
    expect(models[1]).not.toBe(models[0]);
    expect(mocks.stream).not.toHaveBeenCalled();
    expect(mocks.generate.mock.calls[0]?.[0]).toMatchObject({ maxRetries: 0, maxOutputTokens: 4000 });
  });

  it.each([
    { statusCode: 404, message: "Model not found" },
    { statusCode: 429, message: "Too many requests for this model" },
    new Error("No output generated. Check the stream for errors."),
  ])("recovers from a recoverable model failure: %s", async (error) => {
    mocks.generate.mockRejectedValueOnce(error).mockResolvedValueOnce(success);
    await expect(aiJson("Read label", [], schema)).resolves.toEqual(success.output);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
  });

  it("recovers from a blank response without accepting it as a medical result", async () => {
    mocks.generate.mockResolvedValueOnce({ text: "", finishReason: "stop" }).mockResolvedValueOnce(success);
    await expect(aiJson("Read label", [], schema)).resolves.toEqual(success.output);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
  });

  it.each([
    { statusCode: 401, message: "Invalid key" },
    { statusCode: 403, message: "Permission denied" },
    { statusCode: 429, message: "RESOURCE_EXHAUSTED: daily quota exceeded" },
    new Error("Network disconnected"),
  ])("does not switch models for credentials, quota or unknown network outcomes: %s", async (error) => {
    mocks.generate.mockRejectedValue(error);
    await expect(aiJson("Read label", [], schema)).rejects.toThrow();
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it("does not bypass a safety refusal", async () => {
    mocks.generate.mockResolvedValueOnce({ text: "", finishReason: "content-filter" });
    await expect(aiJson("Read label", [], schema)).rejects.toThrow("declined");
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed structured medical output without fallback", async () => {
    mocks.generate.mockResolvedValueOnce({ ...success, output: { name: 12 } });
    await expect(aiJson("Read label", [], schema)).rejects.toThrow();
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it("stops after each configured model has failed once", async () => {
    mocks.generate.mockRejectedValue({ statusCode: 503, message: "High demand" });
    await expect(aiJson("Read label", [], schema)).rejects.toThrow(/busy|try again/i);
    const models = mocks.generate.mock.calls.map(([options]) => options.model);
    expect(models.length).toBe(3);
    expect(new Set(models).size).toBe(3);
  });

  it("keeps the existing Lovable streaming path with no Gemini failover", async () => {
    for (const key of ["GOOGLE_GENERATIVE_AI_API_KEY", "GEMINI_API_KEY", "VITE_GOOGLE_GENERATIVE_AI_API_KEY", "VITE_GEMINI_API_KEY"]) vi.stubEnv(key, "");
    vi.stubEnv("LOVABLE_API_KEY", "test-gateway-key");
    mocks.stream.mockReturnValue(success);
    await expect(aiJson("Read label", [], schema)).resolves.toEqual(success.output);
    expect(mocks.stream).toHaveBeenCalledTimes(1);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
});