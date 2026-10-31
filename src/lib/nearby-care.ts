// Client-safe helpers for the Nearby care tab. No secrets here.

export const CARE_KINDS = [
  { id: "clinic", label: "Medical clinics", phrase: "medical clinics", query: "medical clinic GP", includedType: "medical_clinic" },
  { id: "hospital", label: "Hospitals", phrase: "hospitals", query: "hospital", includedType: "hospital" },
  { id: "polyclinic", label: "Polyclinics", phrase: "polyclinics", query: "polyclinic", includedType: null },
  { id: "tcm", label: "TCM clinics", phrase: "TCM clinics", query: "TCM clinic traditional Chinese medicine", includedType: null },
] as const;

export type CareKind = (typeof CARE_KINDS)[number]["id"];
export const CARE_KIND_IDS = CARE_KINDS.map((k) => k.id) as [CareKind, ...CareKind[]];

/** "all" runs every care type at once and merges the lists. */
export type CareFilter = CareKind | "all";
export const CARE_FILTER_IDS = ["all", ...CARE_KIND_IDS] as [CareFilter, ...CareFilter[]];
export const ALL_CARE = { id: "all", label: "All", phrase: "medical places", query: "", includedType: null } as const;
/** When one place appears under several types, the more specific type wins. */
const KIND_PRIORITY: CareKind[] = ["hospital", "polyclinic", "tcm", "clinic"];

export const SEARCH_RADIUS_M = 5000;
export const MAX_DISTANCE_M = 10000;
export const MAX_RESULTS = 10;
export const MAX_ALL_RESULTS = 20;

export type LatLng = { latitude: number; longitude: number };

export type NearbyPlace = {
  id: string;
  kind: CareKind;
  name: string;
  address: string | null;
  phone: string | null;
  phoneHref: string | null;
  directionsUrl: string;
  distanceMeters: number;
  openNow: boolean | null;
  hours: string[];
};

export type RawPlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  businessStatus?: string;
  primaryType?: string;
  types?: string[];
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
};

const HEALTH_TYPES = new Set([
  "health", "doctor", "hospital", "general_hospital", "medical_clinic", "medical_center",
]);
const TCM_NAME = /\btcm\b|chinese medicine|traditional chinese|acupunct|medical hall|中医|中醫|针灸/i;
const NOT_GP_CLINIC = /\btcm\b|chinese medicine|中医|中醫|dental|dentist|vet(erinary)?\b|animal|aesthetic|beauty/i;

/** Straight-line distance in metres (haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

/** Google lists opening hours Monday first. */
export function todayHours(hours: string[], now = new Date()): string | null {
  if (hours.length !== 7) return null;
  return hours[(now.getDay() + 6) % 7] ?? null;
}

function matchesKind(kind: CareKind, p: RawPlace, name: string): boolean {
  const types = new Set([...(p.types ?? []), ...(p.primaryType ? [p.primaryType] : [])]);
  if (![...types].some((t) => HEALTH_TYPES.has(t))) return false;
  switch (kind) {
    case "hospital":
      return p.primaryType === "hospital" || p.primaryType === "general_hospital" || /hospital/i.test(name);
    case "polyclinic":
      return /polyclinic/i.test(name);
    case "tcm":
      return TCM_NAME.test(name);
    case "clinic":
      return !NOT_GP_CLINIC.test(name) && !/hospital|polyclinic/i.test(name);
  }
}

function phoneHref(p: RawPlace): string | null {
  const raw = p.internationalPhoneNumber ?? p.nationalPhoneNumber;
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, "");
  return /^\+?\d{3,15}$/.test(digits) ? `tel:${digits}` : null;
}

export function directionsUrl(name: string, id: string): string {
  const params = new URLSearchParams({ api: "1", query: name, query_place_id: id });
  return `https://www.google.com/maps/search/?${params}`;
}

/** Keep only operational places of the requested kind, nearest first. */
export function normalizePlaces(raw: RawPlace[], kind: CareKind, origin: LatLng): NearbyPlace[] {
  const seen = new Set<string>();
  const out: NearbyPlace[] = [];
  for (const p of raw) {
    const name = p.displayName?.text?.trim();
    const lat = p.location?.latitude;
    const lng = p.location?.longitude;
    if (!p.id || !name || typeof lat !== "number" || typeof lng !== "number") continue;
    if (seen.has(p.id)) continue;
    if (p.businessStatus && p.businessStatus !== "OPERATIONAL") continue;
    if (!matchesKind(kind, p, name)) continue;
    const distance = distanceMeters(origin, { latitude: lat, longitude: lng });
    if (distance > MAX_DISTANCE_M) continue;
    seen.add(p.id);
    const hours = p.currentOpeningHours?.weekdayDescriptions ?? p.regularOpeningHours?.weekdayDescriptions ?? [];
    const openNow = p.currentOpeningHours?.openNow ?? p.regularOpeningHours?.openNow;
    out.push({
      id: p.id,
      kind,
      name,
      address: p.formattedAddress?.trim() || null,
      phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? null,
      phoneHref: phoneHref(p),
      directionsUrl: directionsUrl(name, p.id),
      distanceMeters: distance,
      openNow: typeof openNow === "boolean" ? openNow : null,
      hours,
    });
  }
  return out.sort((a, b) => a.distanceMeters - b.distanceMeters).slice(0, MAX_RESULTS);
}

/** Each type keeps its nearest few places in "All", so close clinics never crowd out hospitals. */
export const ALL_PER_KIND_MIN = 3;

/** Merge per-type lists for "All": one entry per place, nearest first, every type represented. */
export function mergeAllKinds(lists: Partial<Record<CareKind, NearbyPlace[]>>): NearbyPlace[] {
  const byId = new Map<string, NearbyPlace>();
  for (const kind of KIND_PRIORITY) {
    for (const place of lists[kind] ?? []) {
      if (!byId.has(place.id)) byId.set(place.id, place);
    }
  }
  const nearest = [...byId.values()].sort((a, b) => a.distanceMeters - b.distanceMeters);
  const picked = new Set<string>();
  for (const kind of KIND_PRIORITY) {
    nearest.filter((p) => p.kind === kind).slice(0, ALL_PER_KIND_MIN).forEach((p) => picked.add(p.id));
  }
  for (const p of nearest) {
    if (picked.size >= MAX_ALL_RESULTS) break;
    picked.add(p.id);
  }
  return nearest.filter((p) => picked.has(p.id));
}

export function careKindLabel(kind: CareKind): string {
  const label = CARE_KINDS.find((k) => k.id === kind)!.label;
  return label.replace(/s$/, "");
}
