import { AlertTriangle, CalendarCheck, CalendarX, Eye, Hourglass, Pill, PillBottle, Stethoscope, Calendar, ShieldAlert } from "lucide-react";
import { daysUntilExpiry, describeLook, expiryStatus, expiringSoon, lowSupply, medName, medSpeech, type Medicine } from "@/lib/med-types";
import { SpeakButton } from "./speak-button";
import { ExpiryOutcomeCheck } from "./expiry-outcome";
import { MedicinePhoto } from "./medicine-photo";
import type { ReactNode } from "react";
import { MEDICINE_CATEGORIES, medicineCategory } from "@/lib/medicine-categories";

export function ExpiryBadge({ expiry }: { expiry: string | null }) {
  const s = expiryStatus(expiry);
  if (s === "expired")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-3 py-1 text-base font-bold text-destructive-foreground">
        <CalendarX className="size-5" /> Expired
      </span>
    );
  if (s === "valid")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-base font-bold text-success-foreground">
        <CalendarCheck className="size-5" /> Valid
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-base font-bold text-muted-foreground">
      <Calendar className="size-5" /> Expiry unknown
    </span>
  );
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 border-t-2 border-border py-3">
      <div className="mt-0.5 text-primary">{icon}</div>
      <div>
        <div className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="text-lg">{children}</div>
      </div>
    </div>
  );
}

export function MedicineCard({ med, actions }: { med: Medicine; actions?: ReactNode }) {
  return (
    <article className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-2xl font-bold leading-tight">{medName(med)}</h3>
          <p className="mt-1 text-base font-bold text-muted-foreground">{MEDICINE_CATEGORIES.find((c) => c.id === medicineCategory(med))?.label}</p>
          {med.generic_name && med.brand_name && <p className="text-lg text-muted-foreground">{med.generic_name}</p>}
          {med.strength && <p className="mt-1 text-xl font-bold text-primary">{med.strength}</p>}
        </div>
        <ExpiryBadge expiry={med.expiry_date} />
      </div>
      {med.photo_path && (
        <div className="mt-4">
          <MedicinePhoto path={med.photo_path} name={medName(med)} />
        </div>
      )}
      {(expiringSoon(med.expiry_date) || lowSupply(med.pill_count)) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {expiringSoon(med.expiry_date) && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 text-base font-bold text-warning-foreground">
              <Hourglass className="size-5" />
              {(() => {
                const d = daysUntilExpiry(med.expiry_date);
                return d === 0 ? "Expiring soon · last day" : d === 1 ? "Expiring soon · 1 day left" : `Expiring soon · ${d} days left`;
              })()}
            </span>
          )}
          {lowSupply(med.pill_count) && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 text-base font-bold text-warning-foreground">
              <PillBottle className="size-5" /> Low supply · {med.pill_count} pills left
            </span>
          )}
        </div>
      )}


      {med.is_antibiotic && (
        <div className="mt-4 flex gap-3 rounded-xl border-2 border-destructive bg-destructive/10 p-3 text-lg font-bold text-destructive">
          <ShieldAlert className="size-6 shrink-0" />
          Antibiotic: never take leftover antibiotics without your doctor's direction.
        </div>
      )}

      <div className="mt-4">
        {describeLook(med) && (
          <Row icon={<Eye className="size-6" />} label="How it looks">
            {describeLook(med)}
          </Row>
        )}
        {med.treats && (
          <Row icon={<Pill className="size-6" />} label="What it treats">
            {med.treats}
          </Row>
        )}
        {med.instructions && (
          <Row icon={<Pill className="size-6" />} label="How to use">
            {med.instructions}
          </Row>
        )}
        <Row icon={<Stethoscope className="size-6" />} label="Doctor / clinic">
          {med.prescriber || "Not shown"}
        </Row>
        <Row icon={<Calendar className="size-6" />} label="Dates">
          Dispensed: {med.dispensed_date || "Not shown"} · Expires: {med.expiry_date || "Not shown"}
        </Row>
        {med.warnings.length > 0 && (
          <Row icon={<AlertTriangle className="size-6 text-warning-foreground" />} label="Warnings">
            <ul className="list-disc space-y-1 pl-5">
              {med.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </Row>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <SpeakButton text={medSpeech(med)} />
        {actions}
        {(expiryStatus(med.expiry_date) === "expired" || expiringSoon(med.expiry_date)) && <ExpiryOutcomeCheck med={med} />}
      </div>
    </article>
  );
}
