import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Phone, ScanLine, Archive, HeartPulse, UserRound, Info, Type, MapPin, LoaderCircle, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
  { to: "/account", label: "Account", icon: UserRound },
] as const;

const EMERGENCY_NUMBERS: Record<string, string> = {
  AU: "000", CA: "911", CN: "120", GB: "999", HK: "999", ID: "112", IE: "999",
  IN: "112", JP: "119", KR: "119", MY: "999", NZ: "111", PH: "911", SG: "995",
  TH: "1669", TW: "119", US: "911",
};

const SG_EMERGENCY_NUMBER = "995";

type EmergencyRegion = { country: string; number: string };

function EmergencyBanner() {
  const [region, setRegion] = useState<EmergencyRegion>({ country: "your region", number: "112" });
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("Share your location to show the correct local number.");
  const didFallBack = useRef(false);

  // Location denied/unavailable/failed: treat Singapore as the home region and
  // dial 995 straight away instead of leaving the user to find the number.
  const fallBackToSingapore = () => {
    setLocating(false);
    setRegion({ country: "Singapore", number: SG_EMERGENCY_NUMBER });
    setLocationMessage(`We could not confirm your region. Calling Singapore emergency services on ${SG_EMERGENCY_NUMBER}.`);
    if (didFallBack.current) return;
    didFallBack.current = true;
    window.location.href = `tel:${SG_EMERGENCY_NUMBER}`;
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

  const locate = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Location sharing is not available in this browser.");
      return;
    }
    setLocating(true);
    setLocationMessage("Finding your regional emergency number…");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const params = new URLSearchParams({
            latitude: String(coords.latitude),
            longitude: String(coords.longitude),
            localityLanguage: "en",
          });
          const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
          if (!response.ok) throw new Error("Location lookup failed");
          const data = (await response.json()) as { countryCode?: string; countryName?: string };
          const code = data.countryCode?.toUpperCase();
          const next = {
            country: data.countryName || "your region",
            number: (code && EMERGENCY_NUMBERS[code]) || "112",
          };
          setRegion(next);
          localStorage.setItem("medscan-emergency-region", JSON.stringify(next));
          setLocationMessage(`Emergency number for ${next.country}.`);
        } catch {
          setLocationMessage("We could not confirm your region. Check your local emergency number.");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setLocationMessage("Location was not shared. Check your local emergency number.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 86400000 },
    );
  };

  return (
    <div role="alert" className="bg-emergency text-emergency-foreground">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold">Emergency? Chest pain, trouble breathing, or collapse?</p>
          <p className="mt-1 text-sm font-semibold">{locationMessage}</p>
        </div>
        <div className="flex flex-wrap gap-2">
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
            <a href={`tel:${region.number}`} aria-label={`Call emergency services on ${region.number}`}>
              <Phone aria-hidden /> Call Emergency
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
            <strong>For information only.</strong> MedScan does not give medical advice, diagnosis, or prescriptions. Always
            check with your doctor or pharmacist before taking or stopping any medicine.
          </p>
        </div>
      </footer>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-foreground/80 bg-card">
        <ul className="mx-auto grid max-w-3xl grid-cols-5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                activeOptions={{ exact: true }}
                className="flex min-h-[4.5rem] flex-col items-center justify-center gap-1 text-sm font-bold"
                activeProps={{ className: "bg-primary text-primary-foreground" }}
              >
                <Icon className="size-7" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
