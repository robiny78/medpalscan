import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, LogOut, LogIn, UserPlus, ScanFace, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { HealthcarePortals } from "@/components/healthcare-portals";
import { SocialSignIn } from "@/components/social-sign-in";
import { CaregiverSharing, SharedWithMeList } from "@/components/caregiver-sharing";
import { VideoLauncher } from "@/components/video-launcher";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "MedPalScan — Account & healthcare portals" },
      { name: "description", content: "Manage your MedPalScan account and open official CPF, Health Buddy and HealthHub portals." },
      { property: "og:title", content: "MedPalScan — Account & healthcare portals" },
      { property: "og:description", content: "Save your medicine cabinet and access Singapore’s official healthcare portals securely." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

type Mode = "signin" | "signup" | "link" | "forgot";

function AccountPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <p className="text-xl">Loading…</p>;

  if (user)
    return (
      <div className="space-y-5">
        <h1 className="font-display text-4xl font-bold">Your account</h1>
        <p className="text-xl">
          Signed in as: <strong>{user.email}</strong>
        </p>
        <p className="text-lg">You stay signed in on this device. Your scans and cabinet are stored safely and only you can see them.</p>
        <Button size="lg" variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" onClick={() => supabase.auth.signOut()}>
          <LogOut className="size-6" /> Sign out
        </Button>
        <SharedWithMeList userId={user.id} />
        <CaregiverSharing userId={user.id} email={user.email ?? ""} />
        <VideoLauncher />
        <HealthcarePortals userId={user.id} />
      </div>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const em = email.trim();
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: em, password });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Email or password is not right. Please try again." : error.message);
        toast.success("Signed in");
        navigate({ to: "/cabinet" });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: em, password, options: { emailRedirectTo: `${window.location.origin}/cabinet` } });
        if (error) throw error;
        if (data.session) navigate({ to: "/cabinet" });
        else setSent(`We sent a message to ${em}. Tap the link once to confirm your account. After that, just sign in with your password.`);
      } else if (mode === "link") {
        const { error } = await supabase.auth.signInWithOtp({ email: em, options: { emailRedirectTo: `${window.location.origin}/cabinet` } });
        if (error) throw error;
        setSent(`We sent a sign-in link to ${em}. Tap the link to continue.`);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(em, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent(`We sent a link to ${em}. Tap it to choose your password.`);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const needsPassword = mode === "signin" || mode === "signup";
  const titles: Record<Mode, string> = {
    signin: "Sign in",
    signup: "Create your account",
    link: "Email me a sign-in link",
    forgot: "Set or reset your password",
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-4xl font-bold">Save your medicines</h1>

      <div className="flex gap-3 rounded-xl border-2 border-primary/60 bg-primary/10 p-4 text-lg">
        <ScanFace className="size-8 shrink-0" />
        <p>
          <strong>Face ID or fingerprint:</strong> your phone controls biometric confirmation for Apple, Google and saved passwords.
        </p>
      </div>

      {needsPassword && !sent && <SocialSignIn onSignedIn={() => { void navigate({ to: "/cabinet" }); }} />}

      {needsPassword && (
        <div className="grid grid-cols-2 gap-2" role="tablist">
          {(["signin", "signup"] as const).map((m) => (
            <Button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              variant={mode === m ? "default" : "outline"}
              className="min-h-14 border-2 text-lg font-bold"
              onClick={() => setMode(m)}
            >
              {m === "signin" ? "Sign in" : "New account"}
            </Button>
          ))}
        </div>
      )}

      {sent ? (
        <div className="rounded-xl border-2 border-success bg-success/10 p-5 text-xl">
          <p className="font-bold">Check your email inbox.</p>
          <p className="mt-1">{sent}</p>
          <Button variant="link" className="mt-2 min-h-12 px-0 text-lg" onClick={() => { setSent(null); setMode("signin"); }}>
            Back to sign in
          </Button>
        </div>
      ) : (
        <form className="space-y-4 rounded-2xl border-2 border-foreground/80 bg-card p-5" onSubmit={submit} method="post" action="#">
          <h2 className="text-2xl font-bold">{titles[mode]}</h2>
          <div className="space-y-2">
            <label htmlFor="email" className="text-xl font-bold">Your email</label>
            <Input
              id="email"
              name="username"
              type="email"
              required
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-14 border-2 text-xl md:text-xl"
              placeholder="name@example.com"
            />
          </div>
          {needsPassword && (
            <div className="space-y-2">
              <label htmlFor="password" className="text-xl font-bold">Password</label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-14 border-2 text-xl md:text-xl"
              />
              {mode === "signup" && <p className="text-base">At least 8 characters. Your phone can suggest a strong one and remember it for you.</p>}
            </div>
          )}
          <Button type="submit" size="lg" className="min-h-14 w-full gap-2 text-xl font-bold" disabled={busy}>
            {mode === "signin" && <><LogIn className="size-6" /> {busy ? "Signing in…" : "Sign in"}</>}
            {mode === "signup" && <><UserPlus className="size-6" /> {busy ? "Creating…" : "Create account"}</>}
            {(mode === "link" || mode === "forgot") && <><Mail className="size-6" /> {busy ? "Sending…" : "Send me a link"}</>}
          </Button>
          <div className="flex flex-col items-start gap-1">
            {mode !== "forgot" && (
              <Button type="button" variant="link" className="min-h-12 max-w-full gap-2 whitespace-normal px-0 text-left text-lg" onClick={() => setMode("forgot")}>
                <KeyRound className="size-5 shrink-0" /> Forgot password, or used email links before?
              </Button>
            )}
            {mode !== "link" && (
              <Button type="button" variant="link" className="min-h-12 gap-2 px-0 text-lg" onClick={() => setMode("link")}>
                <Mail className="size-5" /> Email me a sign-in link instead
              </Button>
            )}
            {!needsPassword && (
              <Button type="button" variant="link" className="min-h-12 px-0 text-lg" onClick={() => setMode("signin")}>
                Back to sign in with password
              </Button>
            )}
          </div>
        </form>
      )}
      <HealthcarePortals />
    </div>
  );
}
