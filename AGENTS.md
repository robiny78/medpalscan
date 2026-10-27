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
- Medicine categories are schema-validated scan suggestions based on identifiable label evidence, editable before saving and in Cabinet; uncertain or unidentified products remain uncategorized, and category/expiry filters never narrow safety checks — supports automatic classification without concealing cross-category risks.
- Today reminders use user-owned cloud preferences and standards-based, finite ICS exports with local times and generic alert titles; calendar copies do not synchronize — keeps reminders portable without exposing medicine names on lock screens or promising automatic cancellation.
- Healthcare portal shortcuts are external links to official provider websites, available in both Account states; never collect provider credentials or embed their sign-in pages — preserves independent secure provider authentication.
- Personal healthcare portals are user-owned cloud records displayed alongside fixed shortcuts; validate secure external URLs and scope reads and changes by user — keeps saved links private and portable across devices.
- AI calls go through `src/lib/ai.server.ts` (OpenAI GPT via Lovable AI Gateway (Claude is blocked in the user's region), streamed) and are exposed only via server functions in `src/lib/med.functions.ts` — keeps keys and prompts server-side.
- Cabinet data lives in the `medicines` table scoped by `user_id` with RLS; sign-in supports email/password with native autofill, managed Apple/Google OAuth and magic-link fallback. OAuth uses a public same-origin return URL and validates the returned user before navigation — preserves phone-controlled authentication and private account boundaries.
- Expiry status is computed client-side from `expiry_date` (`expiryStatus`) rather than stored — it changes with time.
- Emergency location lookup is user-initiated in the browser and stores only the resolved country and number, never coordinates — preserves consent and minimizes location data.
- Emergency phone handoff uses a synchronous native tel navigation on explicit taps, with a top-targeted anchor fallback in embedded views — preserves Safari user activation and leaves call confirmation to the phone.
- Today membership derives from nonempty `time_slots`; clearing Today updates slots only, and Cabinet provides slot editing — preserves medicine records and allows rescheduling.
- All three photo entry points share `scan-image.ts` preparation and a schema-validated scanner response — preserves readable label detail and prevents malformed analysis from masquerading as unidentified medicine.
- Instant symptom matching uses a conservative client-side ingredient allowlist, explicit cabinet membership and known valid expiry; it displays saved directions rather than generating doses, and checks duplicates against the entire active cabinet — avoids AI latency and unsupported personalised prescribing.
- Nearby care search runs only through authenticated server functions in `src/lib/nearby.functions.ts` (Google Places/Geocoding via the connector gateway), one bounded search per user tap, with results filtered and distance-sorted by `src/lib/nearby-care.ts`; coordinates are used per search and never stored — limits paid map usage and keeps location data minimal.
- Dose check-off records live in `dose_logs` scoped by user and owned medicine, one row per medicine, time slot and local calendar date; Skip/Taken replace each other and Undo deletes the row — keeps adherence history auditable without altering Cabinet or schedules, and never suggests catch-up doses.
- Medicine look details (colour, shape, imprint) are user-entered columns on `medicines`; photos live in the private `medicine-photos` bucket under the owner's user-id folder, shown via short-lived signed URLs, and are deleted when replaced, removed or when the medicine is deleted — keeps identification photos private and avoids orphaned files.
- Health log entries live in `health_logs` scoped by user, one row per local calendar date; each quick-log tap upserts only its own field, and the 7-day trend and doctor prompts are computed client-side in `src/lib/health-log.ts` — keeps logging one-tap, history editable per day, and prompts non-diagnostic.
- After-visit checklist data (appointments, doctor's advice, visit questions) lives in user-owned tables with RLS; appointment slips are read by an authenticated scanner server function whose schema-validated draft must be reviewed before saving, never returns identity numbers, and calendar exports are single finite ICS events with generic titles — keeps appointment entry quick without storing photos or promising sync with HealthHub.
- Pre-existing illnesses live in `pre_existing_conditions`, one user-owned row per account with RLS, storing stable condition ids plus a free-text note; edits overwrite that row and nothing clears it automatically — keeps the profile permanent, private and translatable.
- Illness-aware medicine cautions are a deterministic, conservative ingredient-rule table in `src/lib/condition-cautions.ts` keyed by saved condition ids, shown wherever medicines are reviewed; the symptom checker receives saved illness labels and notes via `src/lib/symptom-prompt.ts` — keeps warnings predictable without AI, while the AI advice still accounts for chronic illnesses.
- BMI uses the user's saved height in `body_profiles` (one user-owned row) and the latest logged weight; classification thresholds live in `src/lib/bmi.ts` and are computed client-side — keeps BMI current without storing a derived value.
- Caregiver sharing is view-only: owners manage `caregiver_shares` rows (caregiver email + chosen sections); caregivers never get RLS access to owner tables and read only through SECURITY DEFINER RPCs (`shared_with_me`, `caregiver_view`, `leave_caregiver_share`) matched on their verified account email — keeps existing own-data queries unaffected and limits caregivers to the sections the owner picked.
