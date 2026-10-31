import { selectMapsRoute } from "./hosting-config";
import { CARE_KINDS, SEARCH_RADIUS_M, mergeAllKinds, normalizePlaces, type CareFilter, type CareKind, type LatLng, type NearbyPlace, type RawPlace } from "./nearby-care";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";

const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.businessStatus",
  "places.primaryType",
  "places.types",
  "places.currentOpeningHours.openNow",
  "places.currentOpeningHours.weekdayDescriptions",
  "places.regularOpeningHours.weekdayDescriptions",
].join(",");

/**
 * Lovable hosting goes through the Google Maps connector; self-hosting (e.g. Vercel)
 * without LOVABLE_API_KEY calls Google directly with GOOGLE_MAPS_API_KEY.
 */
function mapsTarget() {
  const route = selectMapsRoute(process.env);
  if (route.kind === "none") throw new Error("The nearby search service is not set up yet.");
  if (route.kind === "lovable") {
    return {
      placesUrl: `${GATEWAY_URL}/places/v1/places:searchText`,
      geocodeUrl: `${GATEWAY_URL}/maps/api/geocode/json`,
      headers: { Authorization: `Bearer ${route.lovableKey}`, "X-Connection-Api-Key": route.mapsKey } as Record<string, string>,
    };
  }
  return {
    placesUrl: "https://places.googleapis.com/v1/places:searchText",
    geocodeUrl: "https://maps.googleapis.com/maps/api/geocode/json",
    headers: { "X-Goog-Api-Key": route.mapsKey } as Record<string, string>,
    geocodeKey: route.mapsKey,
  };
}

async function failure(response: Response): Promise<never> {
  const body = await response.text();
  console.error(`Google Maps request failed [${response.status}]: ${body}`);
  if (response.status === 403) {
    if (body.includes("API_KEY_HTTP_REFERRER_BLOCKED")) throw new Error("The maps service key is restricted to websites and cannot search from the server.");
    if (body.includes("API_KEY_SERVICE_BLOCKED")) throw new Error("The maps service key does not allow place searches.");
    throw new Error("The maps service refused this search. Please try again later.");
  }
  if (response.status === 429) throw new Error("Too many searches right now. Please wait a minute and try again.");
  throw new Error("The nearby search is not available right now. Please try again shortly.");
}

/** "All" runs the four type searches together (4 paid requests) and merges them. */
export async function searchNearbyCare(filter: CareFilter, origin: LatLng): Promise<NearbyPlace[]> {
  if (filter !== "all") return searchOneKind(filter, origin);
  const results = await Promise.allSettled(CARE_KINDS.map((k) => searchOneKind(k.id, origin)));
  const ok = results.flatMap((r, i) => (r.status === "fulfilled" ? [[CARE_KINDS[i]!.id, r.value] as const] : []));
  if (!ok.length) throw (results[0] as PromiseRejectedResult).reason;
  return mergeAllKinds(Object.fromEntries(ok));
}

async function searchOneKind(kind: CareKind, origin: LatLng): Promise<NearbyPlace[]> {
  const config = CARE_KINDS.find((k) => k.id === kind)!;
  const target = mapsTarget();
  const response = await fetch(target.placesUrl, {
    method: "POST",
    headers: { ...target.headers, "Content-Type": "application/json", "X-Goog-FieldMask": FIELD_MASK },
    body: JSON.stringify({
      textQuery: config.query,
      ...(config.includedType ? { includedType: config.includedType } : {}),
      pageSize: 20,
      rankPreference: "DISTANCE",
      languageCode: "en",
      locationBias: { circle: { center: origin, radius: SEARCH_RADIUS_M } },
    }),
  });
  if (!response.ok) return failure(response);
  const data = (await response.json()) as { places?: RawPlace[] };
  return normalizePlaces(data.places ?? [], kind, origin);
}

export async function geocodeArea(area: string): Promise<{ origin: LatLng; label: string } | null> {
  const params = new URLSearchParams({ address: area, region: "sg", language: "en" });
  const target = mapsTarget();
  if (target.geocodeKey) params.set("key", target.geocodeKey);
  const response = await fetch(`${target.geocodeUrl}?${params}`, { headers: target.headers });
  if (!response.ok) return failure(response);
  const data = (await response.json()) as {
    status?: string;
    results?: { formatted_address?: string; geometry?: { location?: { lat?: number; lng?: number } } }[];
  };
  if (data.status === "ZERO_RESULTS") return null;
  if (data.status !== "OK") {
    console.error(`Geocoding status ${data.status}`);
    throw new Error("We could not look up that place right now. Please try again shortly.");
  }
  const first = data.results?.[0];
  const lat = first?.geometry?.location?.lat;
  const lng = first?.geometry?.location?.lng;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  return { origin: { latitude: lat, longitude: lng }, label: first?.formatted_address ?? area };
}
