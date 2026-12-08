import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output, streamText, type ModelMessage } from "ai";
import type { z } from "zod";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createLovableAiGatewayRunIdFetch } from "./ai-run-id.server.ts";
import { selectAiRoute } from "./hosting-config";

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
  if (/RESOURCE_EXHAUSTED|quota/i.test(detail))
    return new Error("The Gemini key has run out of quota. Please check billing in Google AI Studio.");
  if (status === 429 || /rate.?limit|too many requests/i.test(detail))
    return new Error("Too many requests right now. Please wait a minute and try again.");
  if (status === 503 || /high demand|overloaded|No output generated/i.test(detail))
    return new Error("The AI service is busy right now. Please try again shortly. Your saved medicines are unchanged.");
  if ((status === 403 && /territory|region/i.test(detail)) || /prohibited.*territory/i.test(detail))
    return new Error("The photo reader isn't available from your current location right now. Please type the medicine name instead.");
  if (/SERVICE_DISABLED|has not been used in project|is disabled/i.test(detail))
    return new Error("The Gemini API is not enabled for this key. Please enable it in Google AI Studio / Google Cloud.");
  if (status === 403) return new Error("The AI service declined this request.");
  if (status === 401) return new Error("The photo reader is not configured correctly. Please contact the app owner.");
  if (status === 404) return new Error("The AI model is not available for this key. Please contact the app owner.");
  if (/AI is not configured/i.test(detail))
    return new Error("AI is not set up on this site. Please add a server-side AI API key and redeploy.");
  return new Error("The AI analysis could not be completed. Please try again or type the medicine name.");
}

/** Captures a direct Google API error body so it can be mapped to a friendly message. */
function createErrorCaptureFetch() {
  let apiError: GatewayError | undefined;
  const fetchFn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await fetch(input, init);
    if (!res.ok) {
      const body = await res.clone().text().catch(() => "");
      // Google reports a bad key as 400 API_KEY_INVALID; treat it as 401.
      const status = res.status === 400 && /API_KEY_INVALID|API key not valid/i.test(body) ? 401 : res.status;
      apiError = { status, body };
    }
    return res;
  };
  return { fetch: fetchFn, getGatewayError: () => apiError };
}

/** Direct providers use non-streaming HTTP; Lovable keeps its existing transport. */
export async function aiJson<T>(system: string, messages: ModelMessage[], schema?: z.ZodType<T>): Promise<T> {
  // Vercel can set an OpenRouter or Gemini key; Lovable retains its gateway.
  const route = selectAiRoute(process.env);
  if (route.kind === "none") throw friendlyError(new Error("AI is not configured."));
  if (route.kind === "gemini") {
    // At most one request per model. Never fail over across providers or bypass refusals.
    let lastErr: unknown;
    for (const model of route.models) {
      try {
        return await aiJsonOnce<T>({ ...route, model }, system, messages, schema);
      } catch (err) {
        lastErr = err;
        if (!(err instanceof RecoverableGeminiError)) throw err;
      }
    }
    if (lastErr instanceof RecoverableGeminiError) throw lastErr.friendly;
    throw friendlyError(lastErr);
  }
  return aiJsonOnce<T>(route, system, messages, schema);
}

class RecoverableGeminiError extends Error {
  constructor(readonly friendly: Error) { super(friendly.message); }
}

function geminiFailureDetails(err: unknown, captured?: GatewayError) {
  let status = captured?.status;
  let detail = captured?.body ?? "";
  const seen = new Set<unknown>();
  let current = err;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const cause = current as { statusCode?: number; responseBody?: string; message?: string; cause?: unknown };
    status ??= cause.statusCode;
    detail += ` ${cause.message ?? ""} ${cause.responseBody ?? ""}`;
    current = cause.cause;
  }
  return { status, detail };
}

async function geminiJsonOnce<T>(
  route: Extract<ReturnType<typeof selectAiRoute>, { kind: "gemini" }>,
  system: string,
  messages: ModelMessage[],
  schema?: z.ZodType<T>,
): Promise<T> {
  const capture = createErrorCaptureFetch();
  const google = createGoogleGenerativeAI({ apiKey: route.apiKey, fetch: capture.fetch });
  try {
    const result = await generateText({
      model: google(route.model),
      instructions: `${system}\nAlways answer in JSON.`,
      messages,
      ...(schema ? { output: Output.object({ schema }) } : {}),
      maxOutputTokens: 4000,
      maxRetries: 0,
    });
    if (result.finishReason === "content-filter") throw new Error("The AI declined to analyse this.");
    if (schema) {
      // Structured answers may have no text; validate the actual object instead.
      const output = result.output;
      if (output === undefined || output === null) throw new Error("No output generated.");
      return schema.parse(output);
    }
    if (!result.text?.trim()) throw new Error("No output generated.");
    const match = result.text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("The AI response could not be read. Please try again.");
    return JSON.parse(match[0]) as T;
  } catch (err) {
    // Do not log prompts, health data, provider bodies or credentials.
    const captured = capture.getGatewayError();
    const { status, detail } = geminiFailureDetails(err, captured);
    const refused = /declined to analyse|content.filter|SAFETY|PROHIBITED_CONTENT|BLOCKLIST|RECITATION/i.test(detail);
    if (refused) throw new Error("The AI declined to analyse this.");
    const friendly = friendlyError({ statusCode: status, message: detail });
    // Quota and configuration failures affect every model; unknown network outcomes
    // and malformed medical JSON are also terminal, not automatic replays.
    const terminal = /quota|RESOURCE_EXHAUSTED|API_KEY_INVALID|SERVICE_DISABLED|permission|billing/i.test(detail)
      || status === 400 || status === 401 || status === 402 || status === 403;
    const recoverable = !terminal && (
      status === 404 || status === 429 || status === 503
      || /high demand|overloaded|No output generated/i.test(detail)
    );
    console.error("Gemini call failed", { model: route.model, status, recoverable });
    if (recoverable) throw new RecoverableGeminiError(friendly);
    throw friendly;
  }
}

async function aiJsonOnce<T>(
  route: Exclude<ReturnType<typeof selectAiRoute>, { kind: "none" }>,
  system: string,
  messages: ModelMessage[],
  schema?: z.ZodType<T>,
): Promise<T> {
  if (route.kind === "gemini") return geminiJsonOnce(route, system, messages, schema);
  if (route.kind === "openrouter") return openrouterJsonOnce(route, system, messages, schema);
  const instructions = `${system}\nAlways answer in JSON.`;
  const output = schema ? { output: Output.object({ schema }) } : {};
  let gw: { getGatewayError: () => GatewayError | undefined };
  let run: () => ReturnType<typeof streamText>;
  {
    const apiKey = route.apiKey;
    const tracking = createRunIdFetch();
    gw = tracking;
    const provider = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey,
      headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
      fetch: tracking.fetch,
    });
    run = () =>
      streamText({
        model: provider.responses(MODEL),
        instructions,
        messages,
        ...output,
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
  }
  let text: string;
  let finish: string | undefined;
  try {
    const result = run();
    text = await result.text;
    finish = await result.finishReason;
    const gatewayError = gw.getGatewayError();
    if (gatewayError) throw { statusCode: gatewayError.status, responseBody: gatewayError.body };
    if (finish === "content-filter") throw new Error("The AI declined to analyse this.");
    if (schema) return await result.output as T;
  } catch (err) {
    console.error("AI call failed", err);
    const gatewayError = gw.getGatewayError();
    if (err instanceof Error && err.message === "The AI declined to analyse this.") throw err;
    const friendly = gatewayError
      ? friendlyError({ statusCode: gatewayError.status, responseBody: gatewayError.body })
      : friendlyError(err);
    throw friendly;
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

async function openrouterJsonOnce<T>(
  route: Extract<ReturnType<typeof selectAiRoute>, { kind: "openrouter" }>,
  system: string,
  messages: ModelMessage[],
  schema?: z.ZodType<T>,
): Promise<T> {
  const capture = createErrorCaptureFetch();
  const provider = createOpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: route.apiKey,
    headers: {
      "Content-Type": "application/json",
      "HTTP-Referer": "https://medpalscan.vercel.app",
      "X-Title": "MedPalScan",
    },
    fetch: capture.fetch,
  });
  try {
    const result = await generateText({
      // OpenRouter implements Chat Completions, not OpenAI's Responses API.
      model: provider.chat(route.model),
      system: `${system}\nAlways answer in JSON.`,
      messages,
      ...(schema ? { output: Output.object({ schema }) } : {}),
      maxOutputTokens: 4000,
      maxRetries: 0,
    });
    const captured = capture.getGatewayError();
    if (captured) throw { statusCode: captured.status, responseBody: captured.body };
    if (result.finishReason === "content-filter") throw new Error("The AI declined to analyse this.");
    if (schema) {
      const output = result.output;
      if (output === undefined || output === null) throw new Error("No output generated.");
      return schema.parse(output);
    }
    if (!result.text?.trim()) throw new Error("No output generated.");
    const match = result.text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("The AI response could not be read.");
    return JSON.parse(match[0]) as T;
  } catch (err) {
    const captured = capture.getGatewayError();
    const { status, detail } = geminiFailureDetails(err, captured);
    // Extract only the upstream error message, never request bodies or SDK errors
    // (which can contain the photo/prompt). Redact credentials even if echoed.
    let upstreamMessage: string | undefined;
    if ((status === 401 || status === 404) && captured) {
      try {
        const body: unknown = JSON.parse(captured.body);
        if (body && typeof body === "object" && "error" in body) {
          const error = body.error;
          if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
            upstreamMessage = error.message;
          }
        }
      } catch {
        // Non-JSON errors may be plain text or an HTML proxy response.
        if (!captured.body.trim().startsWith("<")) upstreamMessage = captured.body;
      }
      upstreamMessage = upstreamMessage?.split(route.apiKey).join("[REDACTED]")
        .replace(/Bearer\s+[^\s"'<>]+/gi, "Bearer [REDACTED]")
        .replace(/sk-or-[a-z0-9_-]+/gi, "[REDACTED]");
    }
    console.error("OpenRouter call failed", {
      model: route.model, status,
      ...(upstreamMessage !== undefined ? { upstreamMessage } : {}),
    });
    if (status === 401 || status === 404)
      throw new Error("The AI service is busy right now. Please try again shortly. Your saved medicines are unchanged.");
    if (/declined to analyse|content.filter|SAFETY|PROHIBITED_CONTENT|BLOCKLIST|RECITATION/i.test(detail))
      throw new Error("The AI declined to analyse this.");
    if (status === 402 || /insufficient.*credits/i.test(detail))
      throw new Error("OpenRouter has insufficient credits for this request. Please ask the app owner to check OpenRouter billing.");
    if (status === 403)
      throw new Error("OpenRouter declined this request. Please ask the app owner to check model access and key permissions.");
    if (/quota|RESOURCE_EXHAUSTED/i.test(detail))
      throw new Error("The OpenRouter service has reached a usage limit. Please ask the app owner to check OpenRouter usage.");
    throw friendlyError({ statusCode: status, message: detail });
  }
}
