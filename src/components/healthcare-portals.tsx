import { ExternalLink, HeartPulse, Hospital, Landmark, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addHealthcarePortal, loadHealthcarePortals, portalSchema, removeHealthcarePortal } from "@/lib/healthcare-portals";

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

export function HealthcarePortals({ userId }: { userId?: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["healthcare-portals", userId];
  const saved = useQuery({ queryKey, queryFn: () => userId ? loadHealthcarePortals(userId) : Promise.resolve([]), enabled: Boolean(userId) });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!userId) return;
    const result = portalSchema.safeParse({ name, url });
    if (!result.success) { setError(result.error.issues[0]?.message ?? "Check the portal details."); return; }
    if (portals.some((portal) => new URL(portal.href).href === result.data.url)) {
      setError("This website is already in your portals."); return;
    }
    setBusy(true); setError(null);
    try {
      await addHealthcarePortal(result.data, userId);
      await queryClient.invalidateQueries({ queryKey });
      setName(""); setUrl(""); setAdding(false);
      toast.success("Portal added");
    } catch (err) { setError(err instanceof Error ? err.message : "The portal could not be saved."); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!userId) return;
    setRemoveBusy(true);
    try {
      await removeHealthcarePortal(id, userId);
      await queryClient.invalidateQueries({ queryKey });
      setRemoving(null); toast.success("Portal removed");
    } catch (err) { toast.error(err instanceof Error ? err.message : "The portal could not be removed."); }
    finally { setRemoveBusy(false); }
  }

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
        {userId && saved.data?.map((portal) => (
          <div key={portal.id} className="flex min-w-0 items-center gap-2">
            <Button asChild variant="outline" className="h-auto min-h-20 min-w-0 flex-1 justify-start gap-4 whitespace-normal border-2 p-4 text-left">
              <a href={portal.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${portal.name} website (opens in a new tab)`}>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-accent text-primary" aria-hidden="true"><Hospital className="size-7!" /></span>
                <span className="min-w-0 flex-1 break-words">
                  <span className="block text-xl font-bold">{portal.name}</span>
                  <span className="block break-all text-base font-normal text-muted-foreground">{new URL(portal.url).hostname}</span>
                </span>
                <ExternalLink className="size-5! shrink-0" aria-hidden="true" />
              </a>
            </Button>
            <Button variant="ghost" className="size-12 shrink-0 text-destructive" aria-label={`Remove ${portal.name}`} title={`Remove ${portal.name}`} onClick={() => setRemoving(portal.id)}><Trash2 className="size-6!" /></Button>
          </div>
        ))}
      </div>
      {userId && saved.isPending && <p role="status" className="text-lg">Loading your saved portals…</p>}
      {userId && saved.isError && <div role="alert" className="text-lg text-destructive">Your saved portals could not be loaded. <Button variant="link" className="min-h-12 text-lg" onClick={() => saved.refetch()}>Try again</Button></div>}
      {removing && <div className="space-y-3 border-2 border-destructive p-4" role="alert">
        <p className="text-lg font-bold">Remove {saved.data?.find((portal) => portal.id === removing)?.name} from your portals?</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="destructive" className="min-h-12 text-lg" disabled={removeBusy} onClick={() => remove(removing)}>{removeBusy ? "Removing…" : "Yes, remove portal"}</Button>
          <Button variant="outline" className="min-h-12 text-lg" disabled={removeBusy} onClick={() => setRemoving(null)}>Keep portal</Button>
        </div>
      </div>}
      {userId ? adding ? (
        <form onSubmit={save} className="space-y-4 border-t-2 border-border pt-4">
          <h3 className="text-xl font-bold">Add a healthcare portal</h3>
          <div className="space-y-2"><label htmlFor="portal-name" className="text-lg font-bold">Institution name</label><Input id="portal-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} placeholder="Hospital or clinic name" className="min-h-14 text-lg md:text-lg" disabled={busy} /></div>
          <div className="space-y-2"><label htmlFor="portal-url" className="text-lg font-bold">Website address</label><Input id="portal-url" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" value={url} onChange={(event) => setUrl(event.target.value)} required maxLength={2048} placeholder="https://…" className="min-h-14 text-lg md:text-lg" disabled={busy} /></div>
          <p className="text-base text-muted-foreground">Use the institution’s official website. Do not include passwords or private sign-in links.</p>
          {error && <p role="alert" className="text-lg text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-3"><Button type="submit" className="min-h-14 gap-2 text-lg" disabled={busy}><Plus className="size-5" />{busy ? "Saving…" : "Save portal"}</Button><Button type="button" variant="outline" className="min-h-14 text-lg" disabled={busy} onClick={() => { setAdding(false); setError(null); }}>Cancel</Button></div>
        </form>
      ) : <Button variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" onClick={() => setAdding(true)}><Plus className="size-6" />Add a healthcare portal</Button> : <p className="text-lg text-muted-foreground">Sign in above to add your own healthcare portals.</p>}
      <p className="text-base text-muted-foreground">Sign in on the official website with Singpass where required. MedPalScan does not access your login details, medical records or fund balances.</p>
      <p className="text-base text-muted-foreground">Health Buddy’s e-services are powered by HealthHub.</p>
    </section>
  );
}