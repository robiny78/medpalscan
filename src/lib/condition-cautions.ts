import { ingredientsOf, medName, type Medicine } from "./med-types";
import { conditionLabel, type ConditionId } from "./pre-existing-conditions";

type CautionCondition = Exclude<ConditionId, "none">;

type Rule = {
  /** Plain-language name of the medicine group. */
  group: string;
  /** Normalized international generic names (see normIngredient). */
  ingredients: string[];
  /** What the group can do for each saved illness. */
  effects: Partial<Record<CautionCondition, string>>;
};

// Deliberately narrow and well-established; this is a prompt to ask a professional, not a full interaction checker.
const NSAIDS = [
  "ibuprofen", "dexibuprofen", "naproxen", "diclofenac", "aceclofenac", "mefenamic acid", "ketoprofen", "dexketoprofen",
  "flurbiprofen", "piroxicam", "meloxicam", "celecoxib", "etoricoxib", "indomethacin", "indometacin", "ketorolac",
  "etodolac", "nabumetone",
];

export const CAUTION_RULES: Rule[] = [
  {
    group: "an oral decongestant",
    ingredients: ["pseudoephedrine", "phenylephrine", "ephedrine"],
    effects: {
      high_blood_pressure: "can raise blood pressure",
      heart_disease: "can speed up the heart and raise blood pressure",
      stroke: "can raise blood pressure",
      diabetes: "can raise blood sugar",
      thyroid: "can worsen an overactive thyroid",
    },
  },
  {
    group: "an anti-inflammatory painkiller (NSAID)",
    ingredients: NSAIDS,
    effects: {
      kidney_disease: "can harm the kidneys, especially at high doses or for many days",
      stomach_ulcer: "can cause stomach bleeding or make ulcers worse",
      high_blood_pressure: "can raise blood pressure and make blood pressure medicines work less well",
      heart_disease: "can strain the heart and cause fluid build-up",
      asthma: "can trigger asthma attacks in some people",
    },
  },
  {
    group: "aspirin",
    ingredients: ["aspirin"],
    effects: {
      stomach_ulcer: "can cause stomach bleeding or make ulcers worse",
      asthma: "can trigger asthma attacks in some people",
    },
  },
  {
    group: "a steroid medicine",
    ingredients: ["prednisolone", "prednisone", "dexamethasone", "methylprednisolone"],
    effects: { diabetes: "can raise blood sugar" },
  },
  {
    group: "a drowsy antihistamine",
    ingredients: ["diphenhydramine", "chlorpheniramine", "chlorphenamine", "promethazine", "doxylamine", "hydroxyzine", "dimenhydrinate", "brompheniramine", "triprolidine", "cyproheptadine"],
    effects: { dementia: "can cause confusion, drowsiness and falls in older adults" },
  },
  {
    group: "paracetamol",
    ingredients: ["paracetamol"],
    effects: { liver_disease: "may need a lower daily limit when the liver is weak" },
  },
  {
    group: "a magnesium or aluminium antacid",
    ingredients: ["magnesium hydroxide", "magnesium trisilicate", "magnesium carbonate", "magnesium oxide", "aluminium hydroxide", "aluminum hydroxide"],
    effects: { kidney_disease: "can build up in the body when the kidneys are weak" },
  },
  {
    group: "tramadol",
    ingredients: ["tramadol"],
    effects: { epilepsy: "can make seizures more likely" },
  },
  {
    group: "a beta-blocker that can affect breathing",
    ingredients: ["propranolol", "nadolol", "sotalol", "timolol", "carvedilol", "labetalol"],
    effects: { asthma: "can tighten the airways", copd: "can tighten the airways" },
  },
];

export type ConditionCaution = {
  condition: CautionCondition;
  conditionLabel: string;
  medicine: Medicine;
  ingredients: string[];
  group: string;
  effect: string;
  message: string;
};

const ADVICE = "Ask your doctor or pharmacist before taking it. If your doctor prescribed it, do not stop it on your own — mention this at your next visit.";

function matches(ingredient: string, target: string) {
  return ingredient === target || new RegExp(`(^|\\s)${target}(\\s|$)`).test(ingredient);
}

/** Saved illnesses that a medicine's active ingredients may affect. */
export function conditionCautions(med: Medicine, conditions: readonly string[]): ConditionCaution[] {
  const saved = new Set(conditions);
  if (!saved.size) return [];
  const ingredients = ingredientsOf(med);
  const out: ConditionCaution[] = [];
  for (const rule of CAUTION_RULES) {
    const found = ingredients.filter((i) => rule.ingredients.some((t) => matches(i, t)));
    if (!found.length) continue;
    for (const [condition, effect] of Object.entries(rule.effects) as [CautionCondition, string][]) {
      if (!saved.has(condition)) continue;
      const label = conditionLabel(condition) ?? condition;
      out.push({
        condition,
        conditionLabel: label,
        medicine: med,
        ingredients: found,
        group: rule.group,
        effect,
        message: `${label}: ${medName(med)} contains ${found.join(", ")}, ${rule.group}, which ${effect}. ${ADVICE}`,
      });
    }
  }
  return out;
}

export function cabinetConditionCautions(meds: Medicine[], conditions: readonly string[]) {
  return meds.filter((m) => m.in_cabinet !== false).flatMap((m) => conditionCautions(m, conditions));
}

const NSAID_STACK_CONDITIONS: CautionCondition[] = ["kidney_disease", "stomach_ulcer"];

/** Two or more separate NSAID/aspirin products in the cabinet when kidney disease or ulcers are saved. */
export function nsaidStack(meds: Medicine[], conditions: readonly string[]) {
  const relevant = NSAID_STACK_CONDITIONS.filter((c) => conditions.includes(c));
  if (!relevant.length) return null;
  const painkillers = meds.filter(
    (m) => m.in_cabinet !== false && ingredientsOf(m).some((i) => [...NSAIDS, "aspirin"].some((t) => matches(i, t))),
  );
  if (painkillers.length < 2) return null;
  const labels = relevant.map((c) => conditionLabel(c) ?? c);
  return {
    medicines: painkillers,
    message: `You have ${painkillers.length} anti-inflammatory painkillers (${painkillers.map(medName).join(", ")}). With ${labels.join(" and ").toLowerCase()}, using more than one, high doses or using them for many days raises the risk of harm. Ask your doctor or pharmacist which one, if any, is right for you.`,
  };
}
