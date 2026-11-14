/**
 * Chooses which AI / maps route the server uses from environment variables.
 * Lovable hosting has only LOVABLE_API_KEY, so it keeps the built-in gateway.
 * Self-hosting (e.g. Vercel) prefers a server-only OpenRouter key, then Gemini.
 */
type Env = Record<string, string | undefined>;

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
/** Bounded direct-Google failover; retired Gemini 2.0/1.5 models are excluded. */
export const GEMINI_FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"];
export const DEFAULT_OPENROUTER_MODEL = "google/gemini-2.5-flash";

export type AiRoute =
  | { kind: "openrouter"; apiKey: string; model: string }
  | { kind: "gemini"; apiKey: string; model: string; models: string[] }
  | { kind: "lovable"; apiKey: string }
  | { kind: "none" };

const clean = (v: string | undefined) => (v ?? "").trim();

const GEMINI_KEY_NAMES = [
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GEMINI_API_KEY",
  "VITE_GOOGLE_GENERATIVE_AI_API_KEY",
  "VITE_GEMINI_API_KEY",
];

export function selectAiRoute(env: Env): AiRoute {
  const openrouter = clean(env["OPENROUTER_API_KEY"]);
  if (openrouter) {
    return {
      kind: "openrouter",
      apiKey: openrouter,
      model: clean(env["OPENROUTER_MODEL"]) || DEFAULT_OPENROUTER_MODEL,
    };
  }
  const gemini = GEMINI_KEY_NAMES.map((k) => clean(env[k])).find(Boolean);
  if (gemini) {
    const model = clean(env["GEMINI_MODEL"]) || clean(env["VITE_GEMINI_MODEL"]) || DEFAULT_GEMINI_MODEL;
    const models = [model, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== model)];
    return { kind: "gemini", apiKey: gemini, model, models };
  }
  const lovable = clean(env["LOVABLE_API_KEY"]);
  if (lovable) return { kind: "lovable", apiKey: lovable };
  return { kind: "none" };
}

export type MapsRoute =
  | { kind: "lovable"; lovableKey: string; mapsKey: string }
  | { kind: "direct"; mapsKey: string }
  | { kind: "none" };

export function selectMapsRoute(env: Env): MapsRoute {
  const mapsKey = clean(env["GOOGLE_MAPS_API_KEY"]);
  if (!mapsKey) return { kind: "none" };
  const lovableKey = clean(env["LOVABLE_API_KEY"]);
  return lovableKey ? { kind: "lovable", lovableKey, mapsKey } : { kind: "direct", mapsKey };
}
