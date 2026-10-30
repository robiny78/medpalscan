/**
 * Chooses which AI / maps route the server uses from environment variables.
 * Lovable hosting has only LOVABLE_API_KEY, so it keeps the built-in gateway.
 * Self-hosting (e.g. Vercel) sets a Gemini key and talks to Google directly.
 */
type Env = Record<string, string | undefined>;

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export type AiRoute =
  | { kind: "gemini"; apiKey: string; model: string }
  | { kind: "lovable"; apiKey: string }
  | { kind: "none" };

const clean = (v: string | undefined) => (v ?? "").trim();

export function selectAiRoute(env: Env): AiRoute {
  const gemini = clean(env["GOOGLE_GENERATIVE_AI_API_KEY"]) || clean(env["GEMINI_API_KEY"]);
  if (gemini) return { kind: "gemini", apiKey: gemini, model: clean(env["GEMINI_MODEL"]) || DEFAULT_GEMINI_MODEL };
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
