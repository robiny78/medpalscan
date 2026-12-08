# OpenRouter on Vercel
- [x] Review Scan and Cabinet Ask AI: retain trimmed server-only key/model defaults and existing schemas/confirmation flow; add required attribution headers and credential-safe 401/404 upstream logging with friendly errors.
- [x] Verify updated OpenRouter transport and both real validated handlers against simulated upstream responses: 70 regression tests passed; preview build OK; frontend and confirmation flow unchanged. Live OpenRouter/Vercel verification remains blocked by unavailable deployment credentials and redeployment.
- [x] Add server-only OpenRouter selection and non-streaming text/photo analysis while preserving Lovable and Gemini paths.
- [x] Verify OpenRouter transport, schema handling, safe error messages and hosting regressions — 78 targeted tests passed, including real SDK requests against simulated OpenRouter responses; preview build OK.
- [ ] Live Vercel OpenRouter success verification — user confirmed redeployment; on 2026-12-08 both real uploaded-image Scan and authenticated Cabinet Ask AI returned the busy error. Separate test account used; its one medicine was deleted and absence verified. Blocked on Vercel's server-side OpenRouter status/upstreamMessage log to distinguish configuration/model errors from capacity failures; no deployment access or provider key available locally.

# Direct video launcher
- [x] Add opt-in single-contact phone selection, multiple-number choice and manual/WhatsApp fallback for unsupported browsers; retain no contact storage and explicit chat opening.
- [x] Twenty-one WhatsApp tests passed; signed-in Account verified unsupported-browser fallback, simulated single-contact/multiple-number selection, explicit correct chat URL, phone section fit and clearing on reload. Physical phone contact picker and two-person calling require device testing.
- [x] Replace Jitsi with an Account WhatsApp click-to-chat launcher, validated international phone entry and no medical-data transfer or stored numbers.
- [x] Thirteen tests passed; signed-in Account validated the intended WhatsApp URL on explicit tap, blocked invalid numbers, cleared the number on reload and fit desktop/phone widths. Actual two-person WhatsApp video calling requires real-device testing.

# Vercel AI reliability
- [x] Correct schema-output detection: valid objects no longer require text; absent output retains bounded failover, malformed objects and refusals stay terminal. All 27 AI/hosting tests passed; live Vercel verification requires redeployment.
- [x] Replace direct Gemini streaming with validated non-streaming responses and bounded model failover; preserve Lovable behavior. Retired Gemini 2.0 excluded.
- [x] Verify transient-error recovery, terminal-error safeguards and hosting regression tests: 23 tests passed with simulated Google failures; live Vercel verification requires redeployment and is not claimed.

# Nearby care
- [x] Add a Nearby tab listing clinics, hospitals, polyclinics and TCM clinics with opening hours and distance.
- [x] Verify signed-in search, distance sorting and phone fit: all four types returned real nearest-first results near Toa Payoh; postal search for Jurong East worked; 8 tests passed; no phone overflow.

# Medicine categories
- [x] Recognize TCM / Western during live capture and photo uploads, retain corrections and save categories to Cabinet.
- [x] Verify real AI recognition, category persistence and scan safeguards: mixed sample labels recognized through upload and simulated live camera; both categories saved and read back through signed-in Cabinet; 20 regression tests passed. Physical phone-camera testing remains device-only.
- [x] Add saved TCM / Western categories, correction controls and combined Cabinet filters.
- [x] Test category persistence and filtering; signed-in change/reload/filter flow verified, 18 regression tests passed, and mobile fit checked. Existing medicines remain Uncategorized until selected.

# Quicker account access
- [x] Enable managed Apple and Google sign-in alongside existing password access.
- [x] Test successful, redirected and failed sign-in outcomes; six tests passed. Verify Account controls on desktop and phone widths and Google handoff to the managed sign-in path. Real provider login and phone biometric confirmation require device testing.

# Healthcare portals
- [x] Add personal institution portals alongside existing Account links, with saved links and removal.
- [x] Verify portal validation, saving, persistence and small-screen fit; six tests passed and signed-in add/reload/remove flow verified without page errors.
- [x] Add adjustable Today calendar alerts with portable export; signed-in time saving, 120-alert calendar download and mobile fit verified. Real-phone calendar import and alert sound remain device-only.
- [x] Add and verify official CPF, Health Buddy and HealthHub shortcuts in both Account states; mobile layout and routing test passed.

# Emergency calls and Today retention
- [x] Verify explicit phone-dialler handoff on an emergency tap for the selected country (browser requested tel:995 and tel:000; seven tests passed; physical iPhone call confirmation remains device-only).
- [x] Make selected-country calls reliable, including during location lookup.
- [x] Clear Today schedules without deleting Cabinet medicines.
- [x] Test both rules and verify the signed-in flow.

# Scanner repair
- [x] Reproduce photo identification with available credits.
- [x] Repair shared photo reader and camera/upload handling.
- [x] Verify upload, camera capture, and live scan with two readable test labels; five regression tests passed.

Physical iPhone Safari camera/HEIC verification requires a real device and is not claimed by these browser checks.

# Symptom quick lookup
- [x] Add instant acute-condition matches from active, unexpired cabinet medicines.
- [x] Display saved directions, dose-limit uncertainty, and cabinet-wide duplicate warnings.
- [x] Test matching safeguards and verify the signed-in Symptoms flow.

Eight tests passed. Signed-in cabinet read and condition selection verified; the live cabinet had no eligible headache match. Browser-only fixtures verified populated matches, saved limits, duplicate warnings, and small-screen fit without changing user data. Personal dose limits are not generated or verified.
# Dose check-off
- [x] Add large Taken / Skip actions with recorded time and Undo for each scheduled Today medicine.
- [x] Verify signed-in Taken / Skip / Undo flow and phone fit: record survived reload, Undo restored buttons, no phone overflow; 3 tests passed.

# Visual identification
- [x] Add photo, pack colour, pill shape and imprint to each Cabinet medicine, with private photo storage.
- [x] Verify signed-in photo upload, look save, reload, search and phone fit; removing the medicine also deleted its photo; 8 tests passed.

# Health log
- [x] Add a Log tab with daily quick-logs for sleep, weight, headache and a note, saved per day to the account.
- [x] Add a 7-day trend view with plain-language summaries and cautious "talk to your doctor" prompts.
- [x] Verify signed-in logging, reload, trend and phone fit with 7 bottom-bar tabs: today and yesterday entries saved, survived reload, trend and prompts showed; test entries removed; 7 tests passed.
- [ ] Language localisation (English, Chinese, Malay, Tamil) — next phase.

# After-visit checklist (Log tab)
- [x] Follow-up appointments: scan slip/screenshot to pre-fill, edit and save; one-tap phone calendar with alerts; HealthHub link.
- [x] Doctor's advice: large-text notes with voice dictation and quick tags.
- [x] Questions for next visit: checklist plus full-screen Doctor Mode check-off.
- [x] Verified signed-in at phone size: sample slip read correctly (no ID number), saved, calendar file with 2 alerts, advice/questions survived reload, Doctor Mode tick saved; test data removed; 6 tests passed. Real-phone microphone and calendar import remain device-only.

# Pre-existing illnesses (Symptoms tab)
- [x] Add a saved checklist of long-term illnesses plus a type-or-speak notes box, kept in the account until changed.
- [x] Verified signed-in at phone size: choices and notes survived reload, "No known illnesses" clears other choices; 6 tests passed; test entry removed.

# Illness-aware safety checks
- [x] Cross-check saved illnesses against active ingredients (decongestants, NSAIDs, aspirin, steroids, drowsy antihistamines, paracetamol, magnesium/aluminium antacids, tramadol, breathing-affecting beta-blockers) in scan review, Cabinet, Symptoms and quick lookup; add Stomach ulcers to the illness list.
- [x] Send saved illnesses and notes to the symptom checker and show "Because of your illnesses" points.
- [x] Verified signed-in at phone size: Cabinet and Symptoms warnings shown, symptom check accounted for high blood pressure and kidney disease; 8 tests passed; test medicines removed.

# BMI and caregiver access
- [x] Add BMI calculator with saved height and Singapore Asian classification to the Log tab.
- [x] Add view-only caregiver sharing with owner-chosen sections, invites and a caregiver view page.

# Caregiver calendar reminders
- [x] Add adjustable, private 30-day calendar exports to the permitted shared medicine schedule.
- [x] Fifteen tests passed; actual signed-in shared view had no scheduled medicines and its empty state was verified. Browser-only populated schedule exported 60 private alerts with an adjusted time; desktop/phone controls fit without changing owner data. Actual phone import/sound requires device testing; existing bottom navigation overflows at 390px, outside this change.
