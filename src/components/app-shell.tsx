import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Phone, ScanLine, Archive, HeartPulse, UserRound, Info, Type, MapPin, LoaderCircle, CalendarClock, MapPinned, NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { openEmergencyDialler } from "@/lib/emergency-call";

const SCALES = [
  { key: "normal", label: "A", size: "18px", name: "Normal" },
  { key: "large", label: "A+", size: "21px", name: "Large" },
  { key: "xl", label: "A++", size: "25px", name: "Extra large" },
] as const;

function FontToggle() {
  const [scale, setScale] = useState<string>("normal");
  useEffect(() => {
    const s = localStorage.getItem("medscan-font") || "normal";
    setScale(s);
  }, []);
  useEffect(() => {
    const s = SCALES.find((x) => x.key === scale) ?? SCALES[0];
    document.documentElement.style.fontSize = s.size;
    localStorage.setItem("medscan-font", scale);
  }, [scale]);
  return (
    <div role="group" aria-label="Text size" className="flex items-center gap-1 rounded-xl border-2 border-foreground/70 p-1">
      <Type className="mx-1 size-5" aria-hidden />
      {SCALES.map((s) => (
        <Button
          key={s.key}
          type="button"
          variant="ghost"
          aria-label={`${s.name} text`}
          aria-pressed={scale === s.key}
          onClick={() => setScale(s.key)}
          className={cn(
            "min-h-12 min-w-12 rounded-lg px-2 font-bold",
            scale === s.key ? "bg-primary text-primary-foreground" : "hover:bg-muted",
          )}
        >
          {s.label}
        </Button>
      ))}
    </div>
  );
}

const NAV = [
  { to: "/", label: "Scan", icon: ScanLine },
  { to: "/today", label: "Today", icon: CalendarClock },
  { to: "/cabinet", label: "Cabinet", icon: Archive },
  { to: "/symptoms", label: "Symptoms", icon: HeartPulse },
  { to: "/health-log", label: "Log", icon: NotebookPen },
  { to: "/nearby", label: "Nearby", icon: MapPinned },
  { to: "/account", label: "Account", icon: UserRound },
] as const;

const EMERGENCY_NUMBERS: Record<string, string> = {
  AU: "000", CA: "911", CN: "120", GB: "999", HK: "999", ID: "112", IE: "999",
  IN: "112", JP: "119", KR: "119", MY: "999", NZ: "111", PH: "911", SG: "995",
  TH: "1669", TW: "119", US: "911",
};

const COUNTRY_NAMES: Record<string, string> = {
  AU: "Australia", CA: "Canada", CN: "China", GB: "United Kingdom", HK: "Hong Kong",
  ID: "Indonesia", IE: "Ireland", IN: "India", JP: "Japan", KR: "South Korea",
  MY: "Malaysia", NZ: "New Zealand", PH: "Philippines", SG: "Singapore",
  TH: "Thailand", TW: "Taiwan", US: "United States",
};

const SG_EMERGENCY_NUMBER = "995";

type EmergencyRegion = { country: string; number: string };

export function EmergencyBanner() {
  const [region, setRegion] = useState<EmergencyRegion>({ country: "your region", number: "112" });
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("Share your location, or pick your country, to show the correct local number.");
  const locationRequest = useRef(0);

  const saveRegion = (next: EmergencyRegion) => {
    setRegion(next);
    localStorage.setItem("medscan-emergency-region", JSON.stringify(next));
    setLocationMessage(`Emergency number for ${next.country}.`);
  };

  // A failed lookup never places a call or overrides a manually chosen country.
  const fallBackToSingapore = () => {
    setLocating(false);
    setRegion({ country: "Singapore", number: SG_EMERGENCY_NUMBER });
    setLocationMessage(`We could not confirm your region. Singapore emergency services: ${SG_EMERGENCY_NUMBER}. Tap Call Emergency to dial.`);
  };

  useEffect(() => {
    const saved = localStorage.getItem("medscan-emergency-region");
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved) as EmergencyRegion;
      if (parsed.country && parsed.number) {
        setRegion(parsed);
        setLocationMessage(`Emergency number for ${parsed.country}.`);
      }
    } catch {
      localStorage.removeItem("medscan-emergency-region");
    }
  }, []);

  const pickCountry = (code: string) => {
    if (!code || !EMERGENCY_NUMBERS[code]) return;
    locationRequest.current += 1;
    setLocating(false);
    saveRegion({ country: COUNTRY_NAMES[code] ?? code, number: EMERGENCY_NUMBERS[code] });
  };

  const locate = () => {
    const request = ++locationRequest.current;
    // Safari blocks location sharing inside embedded previews (iframes); the
    // request fails silently with no prompt. Say so instead of dialing.
    if (window.self !== window.top) {
      setLocationMessage("Location sharing is blocked in this preview. It works on the published app — or pick your country below.");
      return;
    }
    if (!navigator.geolocation) {
      fallBackToSingapore();
      return;
    }
    setLocating(true);
    setLocationMessage("Finding your regional emergency number…");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        if (request !== locationRequest.current) return;
        try {
          const params = new URLSearchParams({
            latitude: String(coords.latitude),
            longitude: String(coords.longitude),
            localityLanguage: "en",
          });
          const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
          if (!response.ok) throw new Error("Location lookup failed");
          const data = (await response.json()) as { countryCode?: string; countryName?: string };
          if (request !== locationRequest.current) return;
          const code = data.countryCode?.toUpperCase();
          saveRegion({
            country: (code && COUNTRY_NAMES[code]) || data.countryName || "your region",
            number: (code && EMERGENCY_NUMBERS[code]) || "112",
          });
        } catch {
          if (request === locationRequest.current) fallBackToSingapore();
        } finally {
          if (request === locationRequest.current) setLocating(false);
        }
      },
      (error) => {
        if (request !== locationRequest.current) return;
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          // On iPhone: Settings > Privacy & Security > Location Services > Safari.
          setRegion({ country: "Singapore", number: SG_EMERGENCY_NUMBER });
          setLocationMessage("Location permission was denied. On iPhone, enable it in Settings > Location Services > Safari — or pick your country below.");
        } else {
          fallBackToSingapore();
        }
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 86400000 },
    );
  };

  return (
    <div role="alert" className="bg-emergency text-emergency-foreground">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold">Emergency? Chest pain, trouble breathing, or collapse?</p>
          <p className="mt-1 text-sm font-semibold">{locationMessage}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Choose your country for the emergency number"
            className="min-h-12 rounded-md border-2 border-emergency-foreground bg-emergency px-2 text-base font-bold text-emergency-foreground"
            value={Object.keys(COUNTRY_NAMES).find((code) => COUNTRY_NAMES[code] === region.country) ?? ""}
            onChange={(e) => pickCountry(e.target.value)}
          >
            <option value="" disabled>
              Country…
            </option>
            {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
              <option key={code} value={code}>
                {name} ({EMERGENCY_NUMBERS[code]})
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            onClick={locate}
            disabled={locating}
            className="min-h-12 border-emergency-foreground bg-emergency text-emergency-foreground hover:bg-emergency-foreground hover:text-emergency"
          >
            {locating ? <LoaderCircle className="animate-spin" aria-hidden /> : <MapPin aria-hidden />}
            {locating ? "Locating…" : "Use my location"}
          </Button>
          <Button asChild className="min-h-12 bg-emergency-foreground px-4 text-lg font-bold text-emergency hover:bg-emergency-foreground/90">
            <a
              href={`tel:${region.number}`}
              target="_top"
              aria-label={`Call emergency services on ${region.number}`}
              onClick={(event) => {
                // Embedded browsers need a native top-level handoff. In Safari,
                // explicitly open the phone URL in this same tap, without awaiting anything.
                if (window.self !== window.top) return;
                event.preventDefault();
                openEmergencyDialler(region.number);
              }}
            >
              <Phone aria-hidden /> Call Emergency · {region.number}
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <EmergencyBanner />

      <header className="border-b-2 border-foreground/80 bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
              <ScanLine className="size-7" />
            </span>
            <span className="font-display text-3xl font-bold tracking-tight">MedPalScan</span>
          </Link>
          <FontToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-36 pt-6">{children}</main>

      <footer className="mx-auto mb-28 w-full max-w-3xl px-4">
        <div className="flex gap-3 rounded-xl border-2 border-foreground/40 bg-muted p-4 text-base">
          <Info className="size-6 shrink-0" />
          <p>
            <strong>For information only.</strong> MedPalScan does not give medical advice, diagnosis, or prescriptions. Always
            check with your doctor or pharmacist before taking or stopping any medicine.
          </p>
        </div>
      </footer>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-foreground/80 bg-card">
        <ul className="mx-auto grid max-w-3xl grid-cols-7">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                activeOptions={{ exact: true }}
                className="flex min-h-[4.5rem] flex-col items-center justify-center gap-1 break-words px-0 text-center text-[0.7rem] font-bold leading-tight tracking-tighter sm:text-sm sm:tracking-normal"
                activeProps={{ className: "bg-primary text-primary-foreground" }}
              >
                <Icon className="size-6 sm:size-7" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
