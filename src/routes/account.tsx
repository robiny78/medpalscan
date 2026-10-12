import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "MedScan — Save with your email" },
      { name: "description", content: "Enter your email to save your scans and medicine cabinet." },
      { property: "og:title", content: "MedScan — Save with your email" },
      { property: "og:description", content: "Keep your medicine cabinet safe in the cloud." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <p className="text-xl">Loading…</p>;

  if (user)
    return (
      <div className="space-y-5">
        <h1 className="font-display text-4xl font-bold">Your account</h1>
        <p className="text-xl">
          Saving to: <strong>{user.email}</strong>
        </p>
        <p className="text-lg">Your scans and cabinet are stored safely and only you can see them.</p>
        <Button size="lg" variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" onClick={() => supabase.auth.signOut()}>
          <LogOut className="size-6" /> Sign out
        </Button>
      </div>
    );

  return (
    <div className="space-y-5">
      <h1 className="font-display text-4xl font-bold">Save your medicines</h1>
      <p className="text-xl">Enter your email. We will send you a link — tap it to open MedScan and your saved cabinet.</p>
      {sent ? (
        <div className="rounded-xl border-2 border-success bg-success/10 p-5 text-xl">
          <p className="font-bold">Check your email inbox.</p>
          <p className="mt-1">We sent a sign-in link to {email}. Tap the link to continue.</p>
          <Button variant="link" className="mt-2 min-h-12 px-0 text-lg" onClick={() => setSent(false)}>
            Use a different email
          </Button>
        </div>
      ) : (
        <form
          className="space-y-3 rounded-2xl border-2 border-foreground/80 bg-card p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const { error } = await supabase.auth.signInWithOtp({
              email: email.trim(),
              options: { emailRedirectTo: `${window.location.origin}/cabinet` },
            });
            setBusy(false);
            if (error) toast.error(error.message);
            else setSent(true);
          }}
        >
          <label htmlFor="email" className="text-xl font-bold">
            Your email
          </label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-14 border-2 text-xl md:text-xl"
            placeholder="name@example.com"
          />
          <Button type="submit" size="lg" className="min-h-14 w-full gap-2 text-xl font-bold" disabled={busy}>
            <Mail className="size-6" /> {busy ? "Sending…" : "Send me a link"}
          </Button>
        </form>
      )}
    </div>
  );
}
