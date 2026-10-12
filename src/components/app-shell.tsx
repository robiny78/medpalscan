import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Phone, ScanLine, Archive, HeartPulse, UserRound, Info, Type } from "lucide-react";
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
        <button
          key={s.key}
          type="button"
          aria-label={`${s.name} text`}
          aria-pressed={scale === s.key}
          onClick={() => setScale(s.key)}
          className={cn(
            "min-h-12 min-w-12 rounded-lg px-2 font-bold",
            scale === s.key ? "bg-primary text-primary-foreground" : "hover:bg-muted",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

const NAV = [
  { to: "/", label: "Scan", icon: ScanLine },
  { to: "/cabinet", label: "My Cabinet", icon: Archive },
  { to: "/symptoms", label: "Symptoms", icon: HeartPulse },
  { to: "/account", label: "Account", icon: UserRound },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div role="alert" className="bg-emergency text-emergency-foreground">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <p className="text-base font-bold">Emergency? Chest pain, trouble breathing, or collapse?</p>
          <a
            href="tel:911"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emergency-foreground px-4 text-lg font-bold text-emergency"
          >
            <Phone className="size-5" /> Call 911
          </a>
        </div>
      </div>

      <header className="border-b-2 border-foreground/80 bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
              <ScanLine className="size-7" />
            </span>
            <span className="font-display text-3xl font-bold tracking-tight">MedScan</span>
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
        <ul className="mx-auto grid max-w-3xl grid-cols-4">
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
