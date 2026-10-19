import { ExternalLink, HeartPulse, Hospital, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";

const portals = [
  {
    name: "CPF",
    detail: "MediSave balance & healthcare funds",
    href: "https://www.cpf.gov.sg/member/ds/dashboards",
    icon: Landmark,
  },
  {
    name: "Health Buddy",
    detail: "SingHealth services & Health Buddy access",
    href: "https://www.singhealth.com.sg/patient-services/health-buddy",
    icon: Hospital,
  },
  {
    name: "HealthHub",
    detail: "Health records, appointments & bills",
    href: "https://eservices.healthhub.sg",
    icon: HeartPulse,
  },
];

export function HealthcarePortals() {
  return (
    <section aria-labelledby="healthcare-portals-title" className="space-y-4 border-t-2 border-border pt-6">
      <h2 id="healthcare-portals-title" className="font-display text-2xl font-bold">Your healthcare portals</h2>
      <div className="grid gap-3">
        {portals.map(({ name, detail, href, icon: Icon }) => (
          <Button key={name} asChild variant="outline" className="h-auto min-h-20 justify-start gap-4 whitespace-normal border-2 p-4 text-left">
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${name} official website (opens in a new tab)`}>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-accent text-primary" aria-hidden="true">
                <Icon className="size-7!" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-bold">{name}</span>
                <span className="block text-lg font-normal text-muted-foreground">{detail}</span>
              </span>
              <ExternalLink className="size-5!" aria-hidden="true" />
            </a>
          </Button>
        ))}
      </div>
      <p className="text-base text-muted-foreground">Sign in on the official website with Singpass where required. MedPalScan does not access your login details, medical records or fund balances.</p>
      <p className="text-base text-muted-foreground">Health Buddy’s e-services are powered by HealthHub.</p>
    </section>
  );
}