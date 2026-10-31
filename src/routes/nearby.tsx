import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Building2, Clock, LayoutGrid, ExternalLink, Hospital, Leaf, LoaderCircle, LocateFixed, MapPin, Navigation, Phone, Search, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpeakButton } from "@/components/speak-button";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { ALL_CARE, CARE_KINDS, careKindLabel, formatDistance, todayHours, type CareFilter, type CareKind, type LatLng, type NearbyPlace } from "@/lib/nearby-care";
import { findNearbyCare, lookUpArea } from "@/lib/nearby.functions";

export const Route = createFileRoute("/nearby")({
  head: () => ({
    meta: [
      { title: "MedPalScan — Clinics & hospitals near you" },
      { name: "description", content: "Find nearby medical clinics, hospitals, polyclinics and TCM clinics with opening hours and distance." },
      { property: "og:title", content: "MedPalScan — Clinics & hospitals near you" },
      { property: "og:description", content: "Nearby clinics, hospitals, polyclinics and TCM clinics with opening hours and how far away they are." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NearbyPage,
});

const KIND_ICONS: Record<CareKind, typeof Stethoscope> = {
  clinic: Stethoscope,
  hospital: Hospital,
  polyclinic: Building2,
  tcm: Leaf,
};

type Origin = { point: LatLng; label: string };

function NearbyPage() {
  const { user, loading } = useAuth();
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [kind, setKind] = useState<CareFilter>("clinic");

  if (loading) return <p className="text-xl">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">Care near you</h1>
        <p className="mt-2 text-xl">Find clinics, hospitals, polyclinics and TCM clinics close by, with opening hours and distance.</p>
      </div>

      {!user ? (
        <div className="space-y-3 rounded-2xl border-2 border-foreground/80 bg-card p-5">
          <p className="text-xl font-bold">Please sign in to search nearby care.</p>
          <p className="text-lg">This keeps the map service private to MedPalScan members.</p>
          <Button asChild size="lg" className="min-h-14 text-xl font-bold">
            <Link to="/account">Sign in</Link>
          </Button>
        </div>
      ) : (
        <>
          <LocationPicker origin={origin} onOrigin={setOrigin} />

          <div role="group" aria-label="Type of care" className="grid grid-cols-2 gap-3">
            {[ALL_CARE, ...CARE_KINDS].map((k) => {
              const Icon = k.id === "all" ? LayoutGrid : KIND_ICONS[k.id];
              const active = kind === k.id;
              return (
                <Button
                  key={k.id}
                  type="button"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  onClick={() => setKind(k.id)}
                  className={cn(
                    k.id === "all" && "col-span-2",
                    "min-h-16 justify-start gap-3 whitespace-normal border-2 px-3 text-left text-lg font-bold [&_svg]:size-7",
                    active ? "hover:bg-primary hover:text-primary-foreground" : "text-foreground",
                  )}
                >
                  <Icon className="size-7 shrink-0" aria-hidden /> {k.id === "all" ? "All nearby care" : k.label}
                </Button>
              );
            })}
          </div>

          {origin ? (
            <Results origin={origin} kind={kind} />
          ) : (
            <p className="rounded-xl border-2 border-dashed border-foreground/50 p-5 text-lg">
              Share your location or type a postal code above to see places near you.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function LocationPicker({ origin, onOrigin }: { origin: Origin | null; onOrigin: (o: Origin) => void }) {
  const lookUp = useServerFn(lookUpArea);
  const [locating, setLocating] = useState(false);
  const [area, setArea] = useState("");
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function locate() {
    setMessage(null);
    if (!navigator.geolocation) {
      setMessage("This browser cannot share your location. Please type your postal code or area instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        onOrigin({ point: { latitude: coords.latitude, longitude: coords.longitude }, label: "your current location" });
      },
      (error) => {
        setLocating(false);
        if (window.self !== window.top) {
          setMessage("Location sharing is blocked inside this preview window. Open the published app, or type your postal code below.");
        } else if (error.code === error.PERMISSION_DENIED) {
          setMessage("Location permission was denied. On iPhone: Settings > Privacy & Security > Location Services > Safari. Or type your postal code below.");
        } else {
          setMessage("We could not find your location. Please type your postal code or area below.");
        }
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 300000 },
    );
  }

  async function searchArea(e: React.FormEvent) {
    e.preventDefault();
    const text = area.trim();
    if (text.length < 2) {
      setMessage("Please type a postal code or area name.");
      return;
    }
    setSearching(true);
    setMessage(null);
    try {
      const res = await lookUp({ data: { area: text } });
      if (res.error || !res.origin) setMessage(res.error ?? "We could not find that place.");
      else onOrigin({ point: res.origin, label: res.label ?? text });
    } catch {
      setMessage("We could not look up that place. Please try again.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <section aria-labelledby="where" className="space-y-4 rounded-2xl border-2 border-foreground/80 bg-card p-5">
      <h2 id="where" className="text-2xl font-bold">Where are you?</h2>
      <Button type="button" size="lg" onClick={locate} disabled={locating} className="min-h-14 w-full gap-2 text-xl font-bold">
        {locating ? <LoaderCircle className="size-6 animate-spin" aria-hidden /> : <LocateFixed className="size-6" aria-hidden />}
        {locating ? "Finding you…" : "Use my current location"}
      </Button>
      <form onSubmit={searchArea} className="space-y-2">
        <label htmlFor="area" className="text-lg font-bold">Or type your postal code or area</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="area"
            value={area}
            maxLength={120}
            autoComplete="postal-code"
            onChange={(e) => setArea(e.target.value)}
            placeholder="e.g. 310019 or Toa Payoh"
            className="h-14 w-full min-w-0 flex-1 border-2 text-xl md:text-xl"
          />
          <Button type="submit" size="lg" variant="outline" disabled={searching} className="min-h-14 gap-2 border-2 text-lg font-bold">
            {searching ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Search className="size-5" aria-hidden />} Search
          </Button>
        </div>
      </form>
      {message && <p role="status" className="rounded-lg border-2 border-warning bg-warning/15 p-3 text-lg font-semibold">{message}</p>}
      {origin && (
        <p className="flex items-start gap-2 text-lg">
          <MapPin className="mt-1 size-5 shrink-0" aria-hidden /> <span>Showing places near <strong>{origin.label}</strong>.</span>
        </p>
      )}
    </section>
  );
}

function Results({ origin, kind }: { origin: Origin; kind: CareFilter }) {
  const find = useServerFn(findNearbyCare);
  const { label, phrase } = kind === "all" ? ALL_CARE : CARE_KINDS.find((k) => k.id === kind)!;
  const q = useQuery({
    // Round to ~100 m so small GPS jitter reuses the same results.
    queryKey: ["nearby-care", kind, origin.point.latitude.toFixed(3), origin.point.longitude.toFixed(3)],
    queryFn: () => find({ data: { kind, origin: origin.point } }),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  if (q.isPending)
    return (
      <p className="flex items-center gap-2 text-xl" role="status">
        <LoaderCircle className="size-6 animate-spin" aria-hidden /> Looking for {phrase}…
      </p>
    );
  const error = q.data?.error ?? (q.isError ? "The nearby search did not work. Please try again." : null);
  if (error)
    return (
      <div role="alert" className="space-y-3 rounded-xl border-2 border-destructive bg-destructive/10 p-5 text-lg">
        <p className="font-bold">{error}</p>
        <Button variant="outline" className="min-h-12 border-2 font-bold" onClick={() => q.refetch()}>Try again</Button>
      </div>
    );
  const places = q.data?.places ?? [];
  if (!places.length)
    return <p className="rounded-xl border-2 border-foreground/50 p-5 text-lg">No {phrase} found within 10 km. Try another type, or check the postal code.</p>;

  return (
    <section aria-label={`Nearby ${label}`} className="space-y-3">
      <h2 className="text-2xl font-bold">
        {places.length} {phrase} nearby, nearest first
      </h2>
      <p className="text-base">Distance is a straight line, not the walking or driving route. Opening hours come from Google Maps — call ahead to confirm, especially on public holidays.</p>
      <ul className="space-y-4">
        {places.map((p) => (
          <PlaceCard key={p.id} place={p} showKind={kind === "all"} />
        ))}
      </ul>
    </section>
  );
}

function PlaceCard({ place, showKind }: { place: NearbyPlace; showKind: boolean }) {
  const KindIcon = KIND_ICONS[place.kind];
  const today = todayHours(place.hours);
  const status =
    place.openNow === true ? { text: "Open now", cls: "border-success bg-success/15" } :
    place.openNow === false ? { text: "Closed now", cls: "border-destructive bg-destructive/10" } :
    { text: "Hours unknown", cls: "border-foreground/50 bg-muted" };
  const spoken = [
    place.name,
    ...(showKind ? [careKindLabel(place.kind)] : []),
    `${formatDistance(place.distanceMeters)} away`,
    status.text,
    today ?? "Opening hours are not listed.",
    place.address ?? "",
  ].join(". ");

  return (
    <li className="space-y-3 rounded-2xl border-2 border-foreground/80 bg-card p-5">
      <h3 className="break-words text-2xl font-bold">{place.name}</h3>
      <div className="flex flex-wrap items-center gap-2 text-lg">
        {showKind && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-foreground/70 bg-muted px-3 py-1 font-bold">
            <KindIcon className="size-5" aria-hidden /> {careKindLabel(place.kind)}
          </span>
        )}
        <span className="rounded-lg border-2 border-primary bg-primary px-3 py-1 font-bold text-primary-foreground">{formatDistance(place.distanceMeters)} away</span>
        <span className={cn("rounded-lg border-2 px-3 py-1 font-bold", status.cls)}>{status.text}</span>
      </div>
      <p className="flex items-start gap-2 text-lg font-semibold">
        <Clock className="mt-1 size-5 shrink-0" aria-hidden /> {today ? `Today: ${today.replace(/^[^:]+:\s*/, "")}` : "Opening hours not listed — call before visiting"}
      </p>
      {place.address && <p className="break-words text-lg">{place.address}</p>}
      {place.hours.length === 7 && (
        <details className="rounded-lg border-2 border-foreground/40 p-3 text-lg">
          <summary className="min-h-10 cursor-pointer font-bold">All opening hours</summary>
          <ul className="mt-2 space-y-1">
            {place.hours.map((h) => (
              <li key={h} className="break-words">{h}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="flex flex-wrap gap-2">
        {place.phoneHref && (
          <Button asChild size="lg" variant="outline" className="min-h-12 gap-2 border-2 text-base font-bold">
            <a href={place.phoneHref} target="_top" aria-label={`Call ${place.name} on ${place.phone}`}>
              <Phone className="size-5" aria-hidden /> Call {place.phone}
            </a>
          </Button>
        )}
        <Button asChild size="lg" variant="outline" className="min-h-12 gap-2 border-2 text-base font-bold">
          <a href={place.directionsUrl} target="_blank" rel="noopener noreferrer">
            <Navigation className="size-5" aria-hidden /> Directions <ExternalLink className="size-4" aria-hidden />
          </a>
        </Button>
        <SpeakButton text={spoken} />
      </div>
    </li>
  );
}
