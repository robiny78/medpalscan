<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- OpenRouter requests share fixed application attribution headers; 401/404 logs include only credential-redacted upstream error messages and return the generic busy error — diagnoses deployment faults without exposing secrets or changing confirmation flows.
- Account video calling opens a validated WhatsApp click-to-chat phone link only on an explicit tap; contact selection requests only tel for one chosen contact in supported secure top-level browsers, with manual entry/WhatsApp app fallback elsewhere; numbers are not persisted, calls start manually inside WhatsApp, and no health data or caregiver permissions transfer — avoids address-book collection, automatic camera activation and misleading call/access guarantees.
- Medicine categories are schema-validated scan suggestions from label evidence, editable in review and Cabinet; uncertain items stay uncategorized, and filters never narrow safety checks — avoids hiding cross-category risks.
- Today reminders are user-owned cloud preferences exported as finite ICS files with local times and generic titles; copies don't sync — portable and private on lock screens.
- Healthcare portals: fixed official shortcuts plus user-owned saved links (secure URLs, user-scoped); never collect provider credentials or embed sign-in pages — preserves provider authentication.
- AI calls go through `src/lib/ai.server.ts` and are exposed only via server functions in `src/lib/med.functions.ts`; `src/lib/hosting-config.ts` prefers server-only OpenRouter, then Gemini, then the Lovable AI Gateway; OpenRouter uses non-streaming Chat Completions with schema validation and no cross-provider replay; Maps remains independent — one codebase serves Vercel and Lovable without replacing medical safeguards or exposing keys.
- Direct Gemini JSON calls use non-streaming generation, validate structured output independently of response text, and make one attempt per configured/fallback model for missing models, capacity throttling or absent output; credentials, quota, refusals, malformed output and unknown network outcomes are terminal, and Lovable transport is unchanged — avoids rejecting valid objects or bypassing medical safeguards.
- Cabinet data is the user-scoped `medicines` table with RLS; sign-in is email/password with autofill, Apple/Google OAuth (same-origin return URL, user validated before navigation) and magic link — private account boundaries.
- Expiry status is computed client-side from `expiry_date`, never stored — it changes with time.
- Emergency: location lookup is user-initiated and stores only country and number, never coordinates; dialling is a synchronous tel navigation on explicit taps (top-targeted anchor fallback in embeds), using the number chosen in the emergency bar — preserves consent and Safari user activation.
- Today membership derives from nonempty `time_slots`; clearing Today only clears slots — Cabinet records survive.
- All photo entry points share `scan-image.ts` and a schema-validated scanner response — readable labels, no malformed results posing as unidentified.
- Instant symptom matching is a conservative client-side ingredient allowlist over valid, in-cabinet medicines, showing saved directions only and checking duplicates across the whole active cabinet — no AI latency or invented doses.
- Nearby care search runs only via authenticated server functions in `src/lib/nearby.functions.ts`, one bounded search per type per tap ("All" runs the four type searches in parallel and merges, deduped by place), filtered/sorted in `src/lib/nearby-care.ts`; coordinates never stored — limits paid usage and location data.
- Dose check-off rows in `dose_logs`: one per user, medicine, slot and local date; Taken/Skip replace each other, Undo deletes — auditable, never suggests catch-up doses.
- Medicine look details are user-entered `medicines` columns; photos live in the private `medicine-photos` bucket under the owner's folder, shown via short-lived signed URLs and deleted on replace/remove/medicine delete — private, no orphans.
- Health log: `health_logs`, one user row per local date; each tap upserts only its field; 7-day trend and prompts computed in `src/lib/health-log.ts` — one-tap, non-diagnostic.
- After-visit data (appointments, advice, questions) are user-owned RLS tables; slip scans return a schema-validated draft reviewed before saving, never identity numbers; calendar exports are single ICS events with generic titles.
- Pre-existing illnesses: one user-owned `pre_existing_conditions` row of stable ids plus a note, overwritten on edit, never auto-cleared — permanent, private, translatable.
- Illness-aware cautions are a deterministic ingredient-rule table in `src/lib/condition-cautions.ts`; the AI symptom check receives saved illnesses via `src/lib/symptom-prompt.ts` — predictable warnings, illness-aware advice.
- BMI uses saved height in `body_profiles` and the latest logged weight, classified client-side in `src/lib/bmi.ts` — never stored.
- Caregiver sharing is view-only: owners manage `caregiver_shares`; caregivers have no RLS access to owner tables and read only via SECURITY DEFINER RPCs matched on verified email — limits them to chosen sections.
- Caregiver calendar exports reuse the finite local-time reminder generator over only the permitted shared medicine payload, with share-specific event IDs and session-only caregiver timing choices — no owner edits, extra data access or calendar synchronization.
- The Symptoms health report is deterministic rules in `src/lib/health-report.ts` over existing data and query keys, storing nothing — predictable, no AI credits, in sync with other tabs.
- Drug-to-drug interaction chart is a deterministic pair-rule table in `src/lib/drug-interactions.ts` over the whole cabinet (Cabinet "Interactions" view, Scan pre-save alert), storing nothing; the AI interaction check stays a supplement — predictable, offline-fast, never narrowed by filters.
