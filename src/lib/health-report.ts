import { calculateBmi, classifyBmi } from "./bmi";
import { cabinetConditionCautions, nsaidStack } from "./condition-cautions";
import { summarizeWeek, type HealthLog } from "./health-log";
import { cabinetDuplicates, expiryStatus, medName, type Medicine, type SymptomAnalysis } from "./med-types";
import { conditionLabel, NO_CONDITIONS } from "./pre-existing-conditions";
import type { DoseLog } from "./dose-log";
import type { Appointment, Advice, VisitQuestion } from "./after-visit";
import { formatAppointmentDate, formatAppointmentTime, sortAppointments, isPastAppointment } from "./after-visit";

/** Ordered from least to most pressing. */
export type ReportLevel = "monitor" | "mention" | "see_doctor" | "urgent";
const RANK: Record<ReportLevel, number> = { monitor: 0, mention: 1, see_doctor: 2, urgent: 3 };

export const LEVEL_TEXT: Record<ReportLevel, { title: string; action: string }> = {
  urgent: {
    title: "Get urgent help now",
    action: "Call emergency services now with the red Call Emergency button. Do not wait for a clinic appointment.",
  },
  see_doctor: {
    title: "See a doctor soon",
    action: "Please visit a clinic or polyclinic within the next day or two. Go sooner, or call emergency services, if you feel worse.",
  },
  mention: {
    title: "Mention these at your next doctor visit",
    action: "Nothing here looks urgent, but these are worth checking with your doctor. Add them to your questions for the doctor.",
  },
  monitor: {
    title: "Nothing in your records needs a doctor right now",
    action: "Keep logging how you feel. See a doctor if a symptom lasts more than 3 days, gets worse, or you are worried.",
  },
};

/** Symptom chips that always need emergency help. */
export const URGENT_SYMPTOMS = ["Chest pain", "Short of breath", "Blood in phlegm"] as const;
/** Illnesses that make a fever more serious. */
export const FEVER_RISK_CONDITIONS = ["diabetes", "heart_disease", "kidney_disease", "liver_disease", "copd", "cancer"] as const;
/** Illnesses that make dizziness worth a prompt check. */
export const DIZZINESS_RISK_CONDITIONS = ["high_blood_pressure", "heart_disease", "diabetes", "stroke"] as const;
/** Average sleep below this (over at least SLEEP_MIN_NIGHTS) is worth mentioning. */
export const LOW_SLEEP_HOURS = 5;
export const SLEEP_MIN_NIGHTS = 3;
/** Skipped doses in the last 7 days worth mentioning. */
export const SKIPPED_DOSES_MENTION = 3;

export type ReportReason = { level: ReportLevel; text: string; question: string };

export type ReportInput = {
  today: string;
  /** The last 7 local dates, oldest first. */
  week: string[];
  symptoms: string[];
  details: string;
  lastCheck: SymptomAnalysis | null;
  conditions: string[];
  conditionNotes: string | null;
  logs: HealthLog[];
  heightCm: number | null;
  latestWeight: { log_date: string; weight_kg: number } | null;
  medicines: Medicine[];
  doses: DoseLog[];
  appointments: Appointment[];
  questions: VisitQuestion[];
  advice: Advice[];
};

export type HealthReport = {
  level: ReportLevel;
  reasons: ReportReason[];
  facts: { title: string; lines: string[] }[];
};

const isNoneChip = (s: string) => /^No .+ symptoms$/.test(s);

export function buildHealthReport(input: ReportInput): HealthReport {
  const reasons: ReportReason[] = [];
  const add = (level: ReportLevel, text: string, question: string) => reasons.push({ level, text, question });
  const symptoms = input.symptoms.filter((s) => !isNoneChip(s));
  const has = (s: string) => symptoms.includes(s);
  const conditions = input.conditions.filter((c) => c !== NO_CONDITIONS);
  const hasCondition = (list: readonly string[]) => conditions.filter((c) => list.includes(c));
  const labels = (ids: string[]) => ids.map((c) => conditionLabel(c) ?? c).join(", ").toLowerCase();

  // Symptoms tapped today.
  for (const s of URGENT_SYMPTOMS)
    if (has(s)) add("urgent", `You chose "${s}". This can be a sign of a serious problem and needs emergency help now.`, `I had ${s.toLowerCase()} — what caused it?`);
  if (input.lastCheck?.urgency === "emergency")
    add("urgent", "Your last symptom check said this may be an emergency.", "My symptom check said it may be an emergency — what should I watch for?");
  else if (input.lastCheck?.urgency === "see_doctor")
    add("see_doctor", "Your last symptom check suggested seeing a doctor.", "My symptom check suggested a doctor visit — can we review my symptoms?");

  const feverRisk = hasCondition(FEVER_RISK_CONDITIONS);
  if (has("Fever") && feverRisk.length)
    add("see_doctor", `You have a fever and ${labels(feverRisk)}. Fevers can be more serious with these illnesses.`, `I had a fever with ${labels(feverRisk)} — does this need checking?`);
  if (has("Fever") && (has("Yellow phlegm") || has("Green phlegm")))
    add("see_doctor", "You have a fever with coloured phlegm. A doctor should check your chest.", "I had a fever with coloured phlegm — do I have a chest infection?");
  if (has("Vomiting") && has("Diarrhoea"))
    add("see_doctor", "You have both vomiting and diarrhoea, which can quickly cause dehydration.", "I had vomiting and diarrhoea — am I dehydrated?");
  const dizzyRisk = hasCondition(DIZZINESS_RISK_CONDITIONS);
  if (has("Dizziness") && dizzyRisk.length)
    add("see_doctor", `You feel dizzy and have ${labels(dizzyRisk)}. Your doctor may need to check your blood pressure, sugar or medicines.`, "I have been feeling dizzy — could it be my blood pressure, sugar or medicines?");

  // Daily log, last 7 days — same thresholds as the Log tab.
  const week = summarizeWeek(input.logs, input.week);
  if (week.severeHeadache)
    add("see_doctor", "You logged a severe headache this week. If it was sudden and very bad, or came with fever, stiff neck, weakness, confusion or trouble speaking, call emergency services.", "I had a severe headache this week — does it need investigating?");
  if (week.headacheDays >= 3)
    add("mention", `You had a headache on ${week.headacheDays} of the last 7 days.`, `I had headaches on ${week.headacheDays} of the last 7 days — what could be causing them?`);
  if (week.weightChange != null && Math.abs(week.weightChange) >= 2)
    add("mention", `Your weight ${week.weightChange > 0 ? "went up" : "went down"} by ${Math.abs(week.weightChange).toFixed(1)} kg this week.`, `My weight changed by ${Math.abs(week.weightChange).toFixed(1)} kg in a week — should I be concerned?`);
  if (week.sleepAverage != null && week.sleepDays >= SLEEP_MIN_NIGHTS && week.sleepAverage < LOW_SLEEP_HOURS)
    add("mention", `You slept an average of ${week.sleepAverage} hours a night this week.`, "I have been sleeping less than 5 hours a night — what can help?");

  // BMI from saved height and latest weight.
  const bmi = calculateBmi(input.latestWeight?.weight_kg, input.heightCm);
  const bmiClass = bmi == null ? null : classifyBmi(bmi);
  if (bmi != null && bmiClass && bmiClass.id !== "healthy")
    add("mention", `Your BMI is ${bmi.toFixed(1)} (${bmiClass.label}). ${bmiClass.risk}`, `My BMI is ${bmi.toFixed(1)} (${bmiClass.label}) — what should I do about my weight?`);

  // Medicines.
  const active = input.medicines.filter((m) => m.in_cabinet !== false);
  const cautions = cabinetConditionCautions(active, conditions);
  for (const c of cautions)
    add("mention", `${medName(c.medicine)} contains ${c.ingredients.join(", ")}, which ${c.effect} with ${c.conditionLabel.toLowerCase()}.`, `Is ${medName(c.medicine)} safe with my ${c.conditionLabel.toLowerCase()}?`);
  const stack = nsaidStack(active, conditions);
  if (stack) add("mention", stack.message, "I have more than one anti-inflammatory painkiller — which one, if any, should I use?");
  for (const d of cabinetDuplicates(active))
    add("mention", `${d.meds.map(medName).join(" and ")} ${d.meds.length === 2 ? "both" : "all"} contain ${d.ingredient}. Taking them together could mean a double dose.`, `${d.meds.map(medName).join(" and ")} contain the same ${d.ingredient} — should I take only one?`);
  const skipped = input.doses.filter((d) => d.status === "skipped" && input.week.includes(d.dose_date)).length;
  if (skipped >= SKIPPED_DOSES_MENTION)
    add("mention", `You skipped ${skipped} doses in the last 7 days. Do not take extra doses to catch up.`, `I skipped ${skipped} doses this week — is that a problem for my treatment?`);

  // Never let two rules say the same thing twice.
  const unique = reasons.filter((r, i) => reasons.findIndex((x) => x.text === r.text) === i).sort((a, b) => RANK[b.level] - RANK[a.level]);
  const level = unique.reduce<ReportLevel>((top, r) => (RANK[r.level] > RANK[top] ? r.level : top), "monitor");

  // Facts the doctor may want, without judgement.
  const facts: HealthReport["facts"] = [];
  facts.push({
    title: "Symptoms today",
    lines: [
      symptoms.length ? symptoms.join(", ") : "No symptoms chosen.",
      ...(input.details.trim() ? [`Notes: ${input.details.trim()}`] : []),
      ...(input.lastCheck ? [`Last symptom check: ${input.lastCheck.summary}`] : []),
    ],
  });
  facts.push({
    title: "Long-term illnesses",
    lines: [
      input.conditions.includes(NO_CONDITIONS) ? "No known illnesses." : conditions.length ? labels(conditions).replace(/^./, (c) => c.toUpperCase()) : "None saved yet.",
      ...(input.conditionNotes?.trim() ? [`Notes: ${input.conditionNotes.trim()}`] : []),
    ],
  });
  const weekNotes = input.logs.filter((l) => input.week.includes(l.log_date) && l.note?.trim());
  facts.push({
    title: "Daily log — last 7 days",
    lines: [
      week.sleepAverage == null ? "No sleep logged." : `Average sleep ${week.sleepAverage} hours over ${week.sleepDays} ${week.sleepDays === 1 ? "night" : "nights"}.`,
      `Headache on ${week.headacheDays} of 7 days${week.severeHeadache ? ", including a severe one" : ""}.`,
      week.weightLast == null ? "No weight logged." : week.weightChange == null ? `Weight ${week.weightLast.toFixed(1)} kg.` : `Weight ${week.weightFirst!.toFixed(1)} to ${week.weightLast.toFixed(1)} kg (${week.weightChange > 0 ? "+" : ""}${week.weightChange.toFixed(1)} kg).`,
      bmi == null ? (input.heightCm == null ? "BMI: add your height in the Log tab." : "BMI: log your weight in the Log tab.") : `BMI ${bmi.toFixed(1)} — ${bmiClass!.label}.`,
      ...weekNotes.map((l) => `Note (${l.log_date}): ${l.note!.trim()}`),
    ],
  });
  const expired = active.filter((m) => expiryStatus(m.expiry_date) === "expired");
  const dupes = cabinetDuplicates(active);
  const taken = input.doses.filter((d) => d.status === "taken" && input.week.includes(d.dose_date)).length;
  facts.push({
    title: "Medicines",
    lines: [
      active.length ? `${active.length} in cabinet: ${active.map(medName).join(", ")}.` : "No medicines saved.",
      ...(input.doses.length ? [`Last 7 days: ${taken} doses taken, ${skipped} skipped.`] : []),
      ...(expired.length ? [`Expired — do not use, ask a pharmacist how to dispose: ${expired.map(medName).join(", ")}.`] : []),
      ...dupes.map((d) => `Same ingredient (${d.ingredient}) in: ${d.meds.map(medName).join(", ")}.`),
    ],
  });
  const upcoming = sortAppointments(input.appointments, input.today).filter((a) => !isPastAppointment(a, input.today));
  const next = upcoming[0];
  const open = input.questions.filter((q) => !q.answered);
  facts.push({
    title: "Doctor visits",
    lines: [
      next ? `Next appointment: ${formatAppointmentDate(next.appointment_date)}${next.appointment_time ? `, ${formatAppointmentTime(next.appointment_time)}` : ""} at ${next.institution}.` : "No upcoming appointment saved.",
      open.length ? `${open.length} ${open.length === 1 ? "question" : "questions"} waiting for the doctor: ${open.map((q) => q.question).join("; ")}.` : "No open questions for the doctor.",
      ...input.advice.slice(0, 3).map((a) => `Doctor's advice: ${a.advice}`),
    ],
  });

  return { level, reasons: unique, facts };
}

/** Plain text for reading aloud or sharing with a doctor or caregiver. */
export function reportText(report: HealthReport, today: string) {
  const head = LEVEL_TEXT[report.level];
  return [
    `MedPalScan health report — ${today}`,
    "",
    `${head.title}. ${head.action}`,
    ...(report.reasons.length ? ["", "Why:", ...report.reasons.map((r) => `- ${r.text}`)] : []),
    ...report.facts.flatMap((f) => ["", `${f.title}:`, ...f.lines.map((l) => `- ${l}`)]),
    "",
    "Information from my own records only. Not a diagnosis.",
  ].join("\n");
}
