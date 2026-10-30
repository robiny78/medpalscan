import { createOpenAI } from "@ai-sdk/openai";
import { Output, streamText, type ModelMessage } from "ai";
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

function googleReason(body: string | undefined): string {
  if (!body) return "";
  try {
    const j = JSON.parse(body.trim().replace(/^data:\s*/, ""));
    const e = Array.isArray(j) ? j[0]?.error : j?.error;
    return typeof e?.message === "string" ? e.message : "";
  } catch {
    return "";
  }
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
  if (/SERVICE_DISABLED|has not been used in project|is disabled/i.test(detail))
    return new Error("The Gemini API is not enabled for this key. Please enable it in Google AI Studio / Google Cloud.");
  if (/RESOURCE_EXHAUSTED|quota/i.test(detail))
    return new Error("The Gemini key has run out of quota. Please check billing in Google AI Studio.");
  if (status === 403) return new Error("The AI service declined this request.");
  if (status === 401) return new Error("The photo reader is not configured correctly. Please contact the app owner.");
  if (status === 404) return new Error("The AI model is not available for this key. Please contact the app owner.");
  if (/AI is not configured/i.test(detail))
    return new Error("AI is not set up on this site. Please add a Gemini API key and redeploy.");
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

/** Streams an AI call and returns parsed JSON from the final text. */
export async function aiJson<T>(system: string, messages: ModelMessage[], schema?: z.ZodType<T>): Promise<T> {
  // Self-hosted deployments (e.g. Vercel) set a Gemini key; Lovable hosting uses the built-in gateway.
  const route = selectAiRoute(process.env);
  if (route.kind === "none") throw friendlyError(new Error("AI is not configured."));
  if (route.kind === "gemini") {
    // Try the configured model, then fallbacks if Google says a model doesn't exist.
    let lastErr: unknown;
    for (const model of route.models) {
      try {
        return await aiJsonOnce<T>({ ...route, model }, system, messages, schema);
      } catch (err) {
        lastErr = err;
        if (!(err instanceof ModelNotFound)) throw err;
      }
    }
    throw friendlyError({ statusCode: 404, message: String((lastErr as Error)?.message ?? "") });
  }
  return aiJsonOnce<T>(route, system, messages, schema);
}

class ModelNotFound extends Error {}

async function aiJsonOnce<T>(
  route: Exclude<ReturnType<typeof selectAiRoute>, { kind: "none" }>,
  system: string,
  messages: ModelMessage[],
  schema?: z.ZodType<T>,
): Promise<T> {
  const instructions = `${system}\nAlways answer in JSON.`;
  const output = schema ? { output: Output.object({ schema }) } : {};
  let gw: { getGatewayError: () => GatewayError | undefined };
  let run: () => ReturnType<typeof streamText>;
  if (route.kind === "gemini") {
    const capture = createErrorCaptureFetch();
    gw = capture;
    const google = createGoogleGenerativeAI({ apiKey: route.apiKey, fetch: capture.fetch });
    run = () =>
      streamText({
        model: google(route.model),
        instructions,
        messages,
        ...output,
        maxOutputTokens: 4000,
        maxRetries: 0,
      });
  } else {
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
    if (gatewayError?.status === 404 && route.kind === "gemini") throw new ModelNotFound(gatewayError.body.slice(0, 300));
    if (err instanceof Error && err.message === "The AI declined to analyse this.") throw err;
    const friendly = gatewayError
      ? friendlyError({ statusCode: gatewayError.status, responseBody: gatewayError.body })
      : friendlyError(err);
    // Self-hosted (Gemini) only: show Google's own reason so the owner can fix setup.
    if (route.kind === "gemini") {
      const reason = googleReason(gatewayError?.body) || (err instanceof Error ? err.message : "");
      if (reason) friendly.message += ` (Google says: ${reason.slice(0, 200)})`;
    }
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
