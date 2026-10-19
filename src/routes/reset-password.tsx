import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "MedPalScan — Choose your password" },
      { name: "description", content: "Set a new password for your MedPalScan account." },
      { property: "og:title", content: "MedPalScan — Choose your password" },
      { property: "og:description", content: "Set a new password for your MedPalScan account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-5">
      <h1 className="font-display text-4xl font-bold">Choose your password</h1>
      <form
        className="space-y-4 rounded-2xl border-2 border-foreground/80 bg-card p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const { error } = await supabase.auth.updateUser({ password });
          setBusy(false);
          if (error) { toast.error(error.message); return; }
          toast.success("Password saved. You are signed in.");
          navigate({ to: "/cabinet" });
        }}
      >
        <input type="email" name="username" autoComplete="username" hidden readOnly />
        <label htmlFor="new-password" className="text-xl font-bold">New password</label>
        <Input
          id="new-password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-14 border-2 text-xl md:text-xl"
        />
        <p className="text-base">At least 8 characters. When your phone offers to save it, tap Save so Face ID can fill it next time.</p>
        <Button type="submit" size="lg" className="min-h-14 w-full gap-2 text-xl font-bold" disabled={busy}>
          <KeyRound className="size-6" /> {busy ? "Saving…" : "Save password"}
        </Button>
      </form>
    </div>
  );
}
