import { ingredientsOf, medName, normIngredient, type Medicine } from "./med-types";

/**
 * Deterministic medicine-to-medicine combination rules.
 * Deliberately narrow and well-established; a prompt to ask a pharmacist, not a complete interaction checker.
 * Never tells the user to stop or start a medicine.
 */

export type InteractionLevel = "serious" | "caution";
export type PairFlagKind = InteractionLevel | "same";

type Group = { label: string; ingredients: string[] };

const g = (label: string, ingredients: string[]): Group => ({ label, ingredients });

const NSAIDS = g("anti-inflammatory painkillers (NSAIDs)", [
  "ibuprofen", "dexibuprofen", "naproxen", "diclofenac", "aceclofenac", "mefenamic acid", "ketoprofen", "dexketoprofen",
  "flurbiprofen", "piroxicam", "meloxicam", "celecoxib", "etoricoxib", "indomethacin", "indometacin", "ketorolac",
  "etodolac", "nabumetone",
]);
const ASPIRIN = g("aspirin", ["aspirin"]);
const ANTICOAGULANTS = g("blood thinners", ["warfarin", "apixaban", "rivaroxaban", "dabigatran", "edoxaban", "acenocoumarol"]);
const ANTIPLATELETS = g("anti-clot medicines", ["clopidogrel", "ticagrelor", "prasugrel", "dipyridamole"]);
const ANTIDEPRESSANTS = g("SSRI/SNRI antidepressants", [
  "fluoxetine", "sertraline", "escitalopram", "citalopram", "paroxetine", "fluvoxamine", "venlafaxine", "duloxetine",
]);
const OPIOIDS = g("strong painkillers or cough medicines (opioids)", [
  "tramadol", "codeine", "dihydrocodeine", "morphine", "oxycodone", "hydrocodone", "fentanyl", "methadone", "tapentadol",
]);
const SEDATIVES = g("sleeping pills or calming medicines", [
  "diazepam", "lorazepam", "alprazolam", "clonazepam", "midazolam", "bromazepam", "nitrazepam", "temazepam", "zolpidem", "zopiclone",
]);
const DROWSY_ANTIHISTAMINES = g("drowsy allergy medicines", [
  "diphenhydramine", "chlorpheniramine", "chlorphenamine", "promethazine", "doxylamine", "hydroxyzine", "dimenhydrinate",
  "brompheniramine", "triprolidine", "cyproheptadine",
]);
const ACE_ARB = g("blood pressure medicines (ACE inhibitors or ARBs)", [
  "enalapril", "lisinopril", "perindopril", "ramipril", "captopril", "losartan", "valsartan", "irbesartan", "telmisartan",
  "candesartan", "olmesartan",
]);
const DIURETICS = g("water pills (diuretics)", ["furosemide", "hydrochlorothiazide", "indapamide", "bumetanide", "chlorthalidone", "torsemide"]);
const POTASSIUM_RAISERS = g("potassium-keeping medicines or potassium supplements", [
  "spironolactone", "eplerenone", "amiloride", "triamterene", "potassium chloride",
]);
const STRONG_STATINS = g("cholesterol medicines (simvastatin or lovastatin)", ["simvastatin", "lovastatin"]);
const MACROLIDE_AZOLES = g("some antibiotics or antifungals", ["clarithromycin", "erythromycin", "itraconazole", "ketoconazole"]);
const WARFARIN = g("warfarin", ["warfarin"]);
const WARFARIN_ANTIBIOTICS = g("some antibiotics or antifungals", [
  "ciprofloxacin", "levofloxacin", "clarithromycin", "erythromycin", "metronidazole", "sulfamethoxazole", "co-trimoxazole",
  "fluconazole", "miconazole",
]);
const NITRATES = g("heart chest-pain medicines (nitrates)", [
  "glyceryl trinitrate", "nitroglycerin", "isosorbide mononitrate", "isosorbide dinitrate", "isosorbide",
]);
const PDE5 = g("sildenafil or tadalafil", ["sildenafil", "tadalafil", "vardenafil"]);
const LITHIUM = g("lithium", ["lithium"]);
const METHOTREXATE = g("methotrexate", ["methotrexate"]);
const TRIMETHOPRIM = g("trimethoprim antibiotics", ["trimethoprim", "co-trimoxazole"]);
const THYROID = g("thyroid medicine", ["levothyroxine", "thyroxine"]);
const MINERAL_BINDERS = g("calcium, iron or antacids", [
  "calcium carbonate", "calcium", "ferrous sulfate", "ferrous sulphate", "ferrous fumarate", "ferrous gluconate", "iron",
  "magnesium hydroxide", "magnesium trisilicate", "aluminium hydroxide", "aluminum hydroxide",
]);
const QUINOLONE_TETRA = g("some antibiotics (quinolones or tetracyclines)", [
  "ciprofloxacin", "levofloxacin", "moxifloxacin", "doxycycline", "tetracycline", "minocycline",
]);
const RATE_BETA = g("beta-blockers", ["atenolol", "bisoprolol", "metoprolol", "propranolol", "carvedilol", "nebivolol"]);
const RATE_CCB = g("verapamil or diltiazem", ["verapamil", "diltiazem"]);
const ALLOPURINOL = g("allopurinol", ["allopurinol"]);
const AZATHIOPRINE = g("azathioprine", ["azathioprine", "mercaptopurine"]);
const DIGOXIN = g("digoxin", ["digoxin"]);
const AMIODARONE = g("amiodarone", ["amiodarone"]);
const CLOPIDOGREL = g("clopidogrel", ["clopidogrel"]);
const OMEPRAZOLE = g("omeprazole or esomeprazole", ["omeprazole", "esomeprazole"]);
// Herbal / TCM ingredients with well-documented effects on other medicines.
const BLEED_HERBS = g("herbs that can thin the blood (ginkgo, danshen, dong quai)", [
  "ginkgo", "ginkgo biloba", "danshen", "dan shen", "salvia miltiorrhiza", "dong quai", "dang gui", "angelica sinensis",
]);
const LICORICE = g("licorice root (gan cao)", ["licorice", "liquorice", "glycyrrhiza", "glycyrrhiza uralensis", "gan cao"]);
const ST_JOHNS = g("St John's wort", ["st john's wort", "st johns wort", "hypericum", "hypericum perforatum"]);

export type InteractionRule = { id: string; level: InteractionLevel; a: Group; b: Group; message: string };

export const INTERACTION_RULES: InteractionRule[] = [
  { id: "anticoag-nsaid", level: "serious", a: ANTICOAGULANTS, b: NSAIDS, message: "Together they raise the risk of serious bleeding, including stomach bleeding." },
  { id: "anticoag-aspirin", level: "serious", a: ANTICOAGULANTS, b: ASPIRIN, message: "Together they raise the risk of serious bleeding." },
  { id: "anticoag-antiplatelet", level: "serious", a: ANTICOAGULANTS, b: ANTIPLATELETS, message: "Together they raise the risk of serious bleeding." },
  { id: "warfarin-antibiotic", level: "serious", a: WARFARIN, b: WARFARIN_ANTIBIOTICS, message: "These can make warfarin much stronger and cause bleeding. Your blood test (INR) may need checking." },
  { id: "warfarin-herb", level: "serious", a: ANTICOAGULANTS, b: BLEED_HERBS, message: "These herbs can add to the blood-thinning effect and cause bleeding." },
  { id: "warfarin-stjohns", level: "serious", a: WARFARIN, b: ST_JOHNS, message: "St John's wort can make warfarin work less well, raising the risk of clots." },
  { id: "ssri-tramadol", level: "serious", a: ANTIDEPRESSANTS, b: g("tramadol", ["tramadol"]), message: "Together they can cause a dangerous reaction (serotonin syndrome) or fits." },
  { id: "ssri-stjohns", level: "serious", a: ANTIDEPRESSANTS, b: ST_JOHNS, message: "Together they can cause a dangerous reaction (serotonin syndrome)." },
  { id: "opioid-sedative", level: "serious", a: OPIOIDS, b: SEDATIVES, message: "Together they can cause heavy drowsiness and dangerously slow breathing." },
  { id: "statin-macrolide", level: "serious", a: STRONG_STATINS, b: MACROLIDE_AZOLES, message: "Together they can cause serious muscle damage." },
  { id: "nitrate-pde5", level: "serious", a: NITRATES, b: PDE5, message: "Together they can make blood pressure drop dangerously low." },
  { id: "lithium-nsaid", level: "serious", a: LITHIUM, b: NSAIDS, message: "NSAIDs can push lithium to harmful levels." },
  { id: "lithium-bp", level: "serious", a: LITHIUM, b: g("ACE inhibitors, ARBs or water pills", [...ACE_ARB.ingredients, ...DIURETICS.ingredients]), message: "These can push lithium to harmful levels." },
  { id: "mtx-trimethoprim", level: "serious", a: METHOTREXATE, b: TRIMETHOPRIM, message: "Together they can seriously lower blood counts." },
  { id: "allopurinol-aza", level: "serious", a: ALLOPURINOL, b: AZATHIOPRINE, message: "Allopurinol can make azathioprine build up to harmful levels." },
  { id: "two-anticoag", level: "serious", a: ANTICOAGULANTS, b: ANTICOAGULANTS, message: "Two blood thinners together greatly raise the risk of bleeding." },
  { id: "antiplatelet-nsaid", level: "caution", a: ANTIPLATELETS, b: NSAIDS, message: "Together they raise the risk of stomach bleeding." },
  { id: "aspirin-nsaid", level: "caution", a: ASPIRIN, b: NSAIDS, message: "Together they raise the risk of stomach bleeding, and some NSAIDs can block aspirin's heart protection." },
  { id: "ssri-bleed", level: "caution", a: ANTIDEPRESSANTS, b: g("NSAIDs, aspirin or blood thinners", [...NSAIDS.ingredients, "aspirin", ...ANTICOAGULANTS.ingredients, ...ANTIPLATELETS.ingredients]), message: "Together they raise the risk of bleeding, especially in the stomach." },
  { id: "nsaid-bp", level: "caution", a: NSAIDS, b: g("blood pressure medicines or water pills", [...ACE_ARB.ingredients, ...DIURETICS.ingredients]), message: "NSAIDs can strain the kidneys and make blood pressure medicines work less well." },
  { id: "acearb-potassium", level: "caution", a: ACE_ARB, b: POTASSIUM_RAISERS, message: "Together they can raise potassium in the blood too much." },
  { id: "opioid-antihistamine", level: "caution", a: g("opioids or sleeping pills", [...OPIOIDS.ingredients, ...SEDATIVES.ingredients]), b: DROWSY_ANTIHISTAMINES, message: "Together they can cause strong drowsiness, confusion and falls." },
  { id: "thyroid-minerals", level: "caution", a: THYROID, b: MINERAL_BINDERS, message: "These can stop thyroid medicine being absorbed. They are usually taken at least 4 hours apart." },
  { id: "antibiotic-minerals", level: "caution", a: QUINOLONE_TETRA, b: MINERAL_BINDERS, message: "These can stop the antibiotic being absorbed. They are usually taken a few hours apart." },
  { id: "beta-ccb", level: "caution", a: RATE_BETA, b: RATE_CCB, message: "Together they can slow the heart too much." },
  { id: "digoxin-amiodarone", level: "caution", a: DIGOXIN, b: g("amiodarone, clarithromycin or verapamil", [...AMIODARONE.ingredients, "clarithromycin", "verapamil"]), message: "These can raise digoxin to harmful levels." },
  { id: "clopidogrel-ppi", level: "caution", a: CLOPIDOGREL, b: OMEPRAZOLE, message: "These stomach medicines can make clopidogrel work less well." },
  { id: "mtx-nsaid", level: "caution", a: METHOTREXATE, b: NSAIDS, message: "NSAIDs can raise methotrexate levels." },
  { id: "antiplatelet-herb", level: "caution", a: g("aspirin or anti-clot medicines", ["aspirin", ...ANTIPLATELETS.ingredients]), b: BLEED_HERBS, message: "These herbs can add to the blood-thinning effect." },
  { id: "licorice-diuretic", level: "caution", a: LICORICE, b: g("water pills or digoxin", [...DIURETICS.ingredients, "digoxin"]), message: "Licorice root can lower potassium and raise blood pressure." },
  { id: "two-nsaids", level: "caution", a: NSAIDS, b: NSAIDS, message: "Two different NSAIDs together add up the risk of stomach bleeding and kidney harm." },
  { id: "two-sedating", level: "caution", a: g("drowsy medicines", [...SEDATIVES.ingredients, ...DROWSY_ANTIHISTAMINES.ingredients]), b: g("drowsy medicines", [...SEDATIVES.ingredients, ...DROWSY_ANTIHISTAMINES.ingredients]), message: "Two drowsy medicines together can cause confusion and falls." },
];

/** Normalized plus raw-lowercase ingredient strings, so salt words like "calcium" are still matchable. */
function ingredientTerms(m: Medicine) {
  const raw = [...(m.active_ingredients ?? []), ...(m.generic_name ? [m.generic_name] : [])].map((s) => s.toLowerCase().trim());
  return [...new Set([...ingredientsOf(m), ...raw.map(normIngredient), ...raw].filter(Boolean))];
}

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hits(terms: string[], group: Group) {
  return group.ingredients.filter((t) => terms.some((term) => new RegExp(`(^|[^a-z])${escape(t)}([^a-z]|$)`).test(term)));
}

export type PairFlag = {
  kind: PairFlagKind;
  ruleId: string;
  /** Ingredient names found in each medicine that triggered the flag. */
  aIngredients: string[];
  bIngredients: string[];
  message: string;
};

const LEVEL_RANK: Record<PairFlagKind, number> = { serious: 0, same: 1, caution: 2 };

/** Flags between two different medicines, most serious first. */
export function pairFlags(a: Medicine, b: Medicine): PairFlag[] {
  const flags: PairFlag[] = [];
  const shared = ingredientsOf(a).filter((i) => ingredientsOf(b).includes(i));
  if (shared.length)
    flags.push({
      kind: "same", ruleId: "same-ingredient", aIngredients: shared, bIngredients: shared,
      message: `Both contain ${shared.join(", ")}. Taking both could mean a double dose.`,
    });
  const ta = ingredientTerms(a);
  const tb = ingredientTerms(b);
  for (const rule of INTERACTION_RULES) {
    for (const [x, y, flip] of [[ta, tb, false], [tb, ta, true]] as const) {
      const ha = hits(x, rule.a);
      const hb = hits(y, rule.b);
      if (!ha.length || !hb.length) continue;
      // Same-group rules (e.g. two NSAIDs) only count different ingredients; identical ones are the "same" flag.
      if (rule.a === rule.b && hb.every((i) => ha.includes(i))) continue;
      flags.push({
        kind: rule.level, ruleId: rule.id,
        aIngredients: flip ? hb : ha, bIngredients: flip ? ha : hb,
        message: rule.message,
      });
      break;
    }
  }
  return flags.sort((p, q) => LEVEL_RANK[p.kind] - LEVEL_RANK[q.kind]);
}

/** Highest-priority flag kind for a pair, or null when no rule matched. */
export function worstKind(flags: PairFlag[]): PairFlagKind | null {
  return flags[0]?.kind ?? null;
}

export type FlaggedPair = { a: Medicine; b: Medicine; aIndex: number; bIndex: number; flags: PairFlag[]; worst: PairFlagKind };

export type InteractionMatrix = {
  meds: Medicine[];
  /** cells[i][j] holds flags between meds i and j; diagonal is empty. */
  cells: PairFlag[][][];
  pairs: FlaggedPair[];
  counts: Record<PairFlagKind, number>;
};

/** Every pair of medicines checked against each other. */
export function buildInteractionMatrix(meds: Medicine[]): InteractionMatrix {
  const cells: PairFlag[][][] = meds.map(() => meds.map(() => []));
  const pairs: FlaggedPair[] = [];
  const counts: Record<PairFlagKind, number> = { serious: 0, same: 0, caution: 0 };
  for (let i = 0; i < meds.length; i++)
    for (let j = i + 1; j < meds.length; j++) {
      const flags = pairFlags(meds[i]!, meds[j]!);
      cells[i]![j] = flags;
      cells[j]![i] = flags;
      const worst = worstKind(flags);
      if (worst) {
        pairs.push({ a: meds[i]!, b: meds[j]!, aIndex: i, bIndex: j, flags, worst });
        counts[worst]++;
      }
    }
  pairs.sort((p, q) => LEVEL_RANK[p.worst] - LEVEL_RANK[q.worst]);
  return { meds, cells, pairs, counts };
}

export type NewItemFlag = { newMed: Medicine; other: Medicine; flags: PairFlag[] };

/**
 * Combinations involving freshly scanned medicines: with each other and with the saved cabinet.
 * Same-ingredient duplicates are left to the existing double-dose warning.
 */
export function newItemInteractions(newMeds: Medicine[], cabinet: Medicine[]): NewItemFlag[] {
  const out: NewItemFlag[] = [];
  const seen = new Set<string>();
  const key = (a: Medicine, b: Medicine, ids: string) => [medName(a).toLowerCase(), medName(b).toLowerCase()].sort().join("|") + "|" + ids;
  const check = (a: Medicine, b: Medicine) => {
    if (medName(a).toLowerCase() === medName(b).toLowerCase()) return;
    const flags = pairFlags(a, b).filter((f) => f.kind !== "same");
    if (!flags.length) return;
    const k = key(a, b, flags.map((f) => f.ruleId).join(","));
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ newMed: a, other: b, flags });
  };
  newMeds.forEach((a, i) => {
    newMeds.slice(i + 1).forEach((b) => check(a, b));
    cabinet.forEach((b) => check(a, b));
  });
  return out.sort((p, q) => LEVEL_RANK[p.flags[0]!.kind] - LEVEL_RANK[q.flags[0]!.kind]);
}

export const FLAG_LABEL: Record<PairFlagKind, string> = {
  serious: "Serious",
  same: "Double dose",
  caution: "Caution",
};

export const INTERACTION_ADVICE = "Ask your pharmacist or doctor before taking these together. If a doctor prescribed them, do not stop on your own.";
