import { CARE_KINDS, SEARCH_RADIUS_M, normalizePlaces, type CareKind, type LatLng, type NearbyPlace, type RawPlace } from "./nearby-care";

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

function credentials() {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) throw new Error("The nearby search service is not set up yet.");
  return { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": mapsKey };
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

export async function searchNearbyCare(kind: CareKind, origin: LatLng): Promise<NearbyPlace[]> {
  const config = CARE_KINDS.find((k) => k.id === kind)!;
  const response = await fetch(`${GATEWAY_URL}/places/v1/places:searchText`, {
    method: "POST",
    headers: { ...credentials(), "Content-Type": "application/json", "X-Goog-FieldMask": FIELD_MASK },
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
  const response = await fetch(`${GATEWAY_URL}/maps/api/geocode/json?${params}`, { headers: credentials() });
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
