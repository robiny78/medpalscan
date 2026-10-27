import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Eye, Send, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addCaregiver, inviteMessage, leaveSharedAccess, listMyCaregivers, listSharedWithMe, MAX_CAREGIVERS, removeCaregiver,
  sectionLabel, SHARE_SECTIONS, toggleSection, updateCaregiverSections, type CaregiverShare, type ShareSection,
} from "@/lib/caregiver";
import { cn } from "@/lib/utils";

function SectionChecklist({ value, onToggle, disabled, idPrefix }: { value: ShareSection[]; onToggle: (id: ShareSection) => void; disabled?: boolean; idPrefix: string }) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-lg font-bold">What can they see?</legend>
      {SHARE_SECTIONS.map((s) => {
        const on = value.includes(s.id);
        return (
          <button
            key={s.id}
            id={`${idPrefix}-${s.id}`}
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={() => onToggle(s.id)}
            className={cn("flex min-h-14 w-full items-center gap-3 rounded-xl border-2 p-3 text-left", on ? "border-primary bg-primary/10" : "border-foreground/40 bg-background")}
          >
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md border-2", on ? "border-primary bg-primary text-primary-foreground" : "border-foreground/60")}>
              {on && <Check className="size-6" aria-hidden />}
            </span>
            <span>
              <span className="block text-lg font-bold">{s.label}</span>
              <span className="block text-base text-muted-foreground">{s.detail}</span>
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}

async function sendInvite(ownerEmail: string, caregiverEmail: string) {
  const text = inviteMessage(ownerEmail, window.location.origin);
  try {
    if (navigator.share) {
      await navigator.share({ title: "MedPalScan caregiver access", text });
      return;
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
  }
  window.location.href = `mailto:${encodeURIComponent(caregiverEmail)}?subject=${encodeURIComponent("MedPalScan caregiver access")}&body=${encodeURIComponent(text)}`;
}

function CaregiverRow({ share, userId, ownerEmail }: { share: CaregiverShare; userId: string; ownerEmail: string }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [sections, setSections] = useState<ShareSection[]>(share.sections);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["caregivers", userId] });

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true);
    try {
      await action();
      await refresh();
      toast.success(message);
      setEditing(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl border-2 border-foreground/60 bg-background p-4">
      <p className="break-all text-xl font-bold">{share.caregiver_email}</p>
      <p className="mt-1 text-lg">Can see: {share.sections.map(sectionLabel).join(", ")}</p>
      {editing ? (
        <div className="mt-3 space-y-3">
          <SectionChecklist idPrefix={share.id} value={sections} onToggle={(id) => setSections((s) => toggleSection(s, id))} disabled={busy} />
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-14 text-lg font-bold" disabled={busy} onClick={() => run(() => updateCaregiverSections(userId, share.id, sections), "Sharing updated.")}>Save changes</Button>
            <Button variant="outline" className="min-h-14 border-2 text-lg font-bold" disabled={busy} onClick={() => { setSections(share.sections); setEditing(false); }}>Cancel</Button>
          </div>
        </div>
      ) : confirmRemove ? (
        <div role="alert" className="mt-3 space-y-2 rounded-xl border-2 border-destructive p-3">
          <p className="text-lg font-bold">Stop sharing with {share.caregiver_email}? They will lose access straight away.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" className="min-h-14 text-lg font-bold" disabled={busy} onClick={() => run(() => removeCaregiver(userId, share.id), "Caregiver access removed.")}>Yes, remove</Button>
            <Button variant="outline" className="min-h-14 border-2 text-lg font-bold" disabled={busy} onClick={() => setConfirmRemove(false)}>Keep</Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-14 border-2 text-lg font-bold" onClick={() => setEditing(true)}>Change sections</Button>
          <Button variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" onClick={() => sendInvite(ownerEmail, share.caregiver_email)}>
            <Send className="size-5" aria-hidden /> Send invite
          </Button>
          <Button variant="outline" className="min-h-14 gap-2 border-2 border-destructive text-lg font-bold text-destructive" onClick={() => setConfirmRemove(true)}>
            <Trash2 className="size-5" aria-hidden /> Remove
          </Button>
        </div>
      )}
    </li>
  );
}

export function CaregiverSharing({ userId, email }: { userId: string; email: string }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["caregivers", userId], queryFn: () => listMyCaregivers(userId) });
  const [adding, setAdding] = useState(false);
  const [caregiverEmail, setCaregiverEmail] = useState("");
  const [sections, setSections] = useState<ShareSection[]>(["medicines", "doses"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = q.data ?? [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await addCaregiver(userId, { caregiver_email: caregiverEmail, sections }, email);
      await queryClient.invalidateQueries({ queryKey: ["caregivers", userId] });
      toast.success("Access shared. Now send them an invite.");
      const added = caregiverEmail.trim().toLowerCase();
      setCaregiverEmail("");
      setAdding(false);
      void sendInvite(email, added);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="caregiver-title" className="space-y-4 rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 id="caregiver-title" className="flex items-center gap-3 text-2xl font-bold"><Users className="size-7" aria-hidden /> Caregiver access</h2>
      <p className="text-lg">
        Let a family member or caregiver see your information on their own phone. They sign in with their own MedPalScan account using the email you enter. They can only look — they cannot change anything.
      </p>

      {q.isError && <p role="alert" className="text-lg font-semibold text-destructive">{(q.error as Error).message}</p>}
      {list.length > 0 && <ul className="space-y-3">{list.map((s) => <CaregiverRow key={s.id} share={s} userId={userId} ownerEmail={email} />)}</ul>}
      {q.isSuccess && list.length === 0 && !adding && <p className="text-lg font-semibold">You are not sharing with anyone.</p>}

      {adding ? (
        <form onSubmit={submit} className="space-y-4 rounded-xl border-2 border-primary p-4">
          <div className="space-y-2">
            <label htmlFor="caregiver-email" className="text-lg font-bold">Caregiver's email</label>
            <Input
              id="caregiver-email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              autoComplete="off"
              required
              value={caregiverEmail}
              onChange={(e) => setCaregiverEmail(e.target.value)}
              className="h-14 border-2 text-xl md:text-xl"
              placeholder="caregiver@example.com"
            />
          </div>
          <SectionChecklist idPrefix="new" value={sections} onToggle={(id) => setSections((s) => toggleSection(s, id))} disabled={busy} />
          <p className="text-base text-muted-foreground">Medicine photos stay private and are not shared.</p>
          {error && <p role="alert" className="text-lg font-semibold text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-h-14 gap-2 text-lg font-bold" disabled={busy}><UserPlus className="size-5" aria-hidden /> {busy ? "Sharing…" : "Share access"}</Button>
            <Button type="button" variant="outline" className="min-h-14 border-2 text-lg font-bold" disabled={busy} onClick={() => { setAdding(false); setError(null); }}>Cancel</Button>
          </div>
        </form>
      ) : (
        list.length < MAX_CAREGIVERS && (
          <Button size="lg" className="min-h-14 gap-2 text-lg font-bold" onClick={() => setAdding(true)}>
            <UserPlus className="size-6" aria-hidden /> Add a caregiver
          </Button>
        )
      )}
    </section>
  );
}

export function SharedWithMeList({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["shared-with-me", userId], queryFn: listSharedWithMe });
  const [busy, setBusy] = useState<string | null>(null);
  if (!q.data?.length) return null;

  async function leave(id: string) {
    setBusy(id);
    try {
      await leaveSharedAccess(id);
      await queryClient.invalidateQueries({ queryKey: ["shared-with-me", userId] });
      toast.success("You will no longer see this person's information.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="shared-title" className="space-y-4 rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 id="shared-title" className="flex items-center gap-3 text-2xl font-bold"><Eye className="size-7" aria-hidden /> Shared with me</h2>
      <p className="text-lg">People who let you look after their medicines.</p>
      <ul className="space-y-3">
        {q.data.map((s) => (
          <li key={s.share_id} className="rounded-xl border-2 border-foreground/60 bg-background p-4">
            <p className="break-all text-xl font-bold">{s.owner_email}</p>
            <p className="mt-1 text-lg">You can see: {s.sections.map(sectionLabel).join(", ")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild size="lg" className="min-h-14 gap-2 text-lg font-bold">
                <Link to="/caregiver" search={{ share: s.share_id }}><Eye className="size-5" aria-hidden /> View</Link>
              </Button>
              <Button variant="outline" className="min-h-14 border-2 text-lg font-bold" disabled={busy === s.share_id} onClick={() => leave(s.share_id)}>
                Stop viewing
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
