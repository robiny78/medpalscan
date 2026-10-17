import { createOpenAI } from "@ai-sdk/openai";
import { Output, streamText, type ModelMessage } from "ai";
import type { z } from "zod";
import { createLovableAiGatewayRunIdFetch } from "./ai-run-id.server.ts";

const MODEL = "openai/gpt-6-astra";

type GatewayError = { status: number; body: string };

function createRunIdFetch() {
  const tracking = createLovableAiGatewayRunIdFetch();
  let gatewayError: GatewayError | undefined;
  const fetchFn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await tracking.fetch(input, init);
    if (!res.ok) {
      // Capture the gateway's real error (e.g. 402 out of credits) — the SDK
      // otherwise swallows it and reports a generic "no output generated".
      gatewayError = { status: res.status, body: await res.clone().text().catch(() => "") };
    }
    return res;
  };
  return { fetch: fetchFn, getGatewayError: () => gatewayError };
}

function friendlyError(err: unknown): Error {
  // Walk the whole cause chain — the SDK often wraps gateway errors
  // (e.g. AI_NoOutputGeneratedError) and hides the real status inside.
  let detail = "";
  let status: number | undefined;
  let e = err as { statusCode?: number; message?: string; responseBody?: string; cause?: unknown } | undefined;
  while (e) {
    detail += ` ${e.message ?? ""} ${e.responseBody ?? ""}`;
    status ??= e.statusCode;
    e = e.cause as typeof e;
  }
  if (status === 402 || /payment_required|not enough credits|insufficient.*credits/i.test(detail))
    return new Error("The AI service is out of credits. Please ask the app owner to top up.");
  if (status === 429 || /rate.?limit|too many requests/i.test(detail))
    return new Error("Too many requests right now. Please wait a minute and try again.");
  if ((status === 403 && /territory|region/i.test(detail)) || /prohibited.*territory/i.test(detail))
    return new Error("The photo reader isn't available from your current location right now. Please type the medicine name instead.");
  if (status === 403) return new Error("The AI service declined this request.");
  if (status === 401) return new Error("The photo reader is not configured correctly. Please contact the app owner.");
  return new Error("The AI analysis could not be completed. Please try again or type the medicine name.");
}

/** Streams an AI call and returns parsed JSON from the final text. */
export async function aiJson<T>(system: string, messages: ModelMessage[], schema?: z.ZodType<T>): Promise<T> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI is not configured.");
  const gw = createRunIdFetch();
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: gw.fetch,
  });
  let text: string;
  let finish: string | undefined;
  try {
    const result = streamText({
      model: provider.responses(MODEL),
      instructions: `${system}\nAlways answer in JSON.`,
      messages,
      ...(schema ? { output: Output.object({ schema }) } : {}),
      maxOutputTokens: 4000,
      maxRetries: 0,
      providerOptions: {
        openai: {
          store: false,
          forceReasoning: true,
          reasoningEffort: "low",
          reasoningSummary: "auto",
          include: ["reasoning.encrypted_content"],
        },
      },
    });
    text = await result.text;
    finish = await result.finishReason;
    const gatewayError = gw.getGatewayError();
    if (gatewayError) throw { statusCode: gatewayError.status, responseBody: gatewayError.body };
    if (finish === "content-filter") throw new Error("The AI declined to analyse this.");
    if (schema) return await result.output as T;
  } catch (err) {
    console.error("AI call failed", err);
    const gatewayError = gw.getGatewayError();
    if (gatewayError) throw friendlyError({ statusCode: gatewayError.status, responseBody: gatewayError.body });
    if (err instanceof Error && err.message === "The AI declined to analyse this.") throw err;
    throw friendlyError(err);
  }
  if (!text?.trim()) {
    throw new Error(finish === "content-filter" ? "The AI declined to analyse this." : "No analysis was returned.");
  }
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("The AI response could not be read. Please try again.");
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    throw new Error("The AI response could not be read. Please try again.");
  }
}
