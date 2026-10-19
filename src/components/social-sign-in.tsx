import { useState } from "react";
import { Apple, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

type Provider = "apple" | "google";

export function SocialSignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [pending, setPending] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(provider: Provider) {
    setPending(provider);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
        ...(provider === "google" ? { extraParams: { prompt: "select_account" } } : {}),
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!data.user) throw new Error("Sign-in was not completed. Please try again.");
      onSignedIn();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in was not completed. Please try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      {(["apple", "google"] as const).map((provider) => (
        <Button
          key={provider}
          type="button"
          variant="outline"
          className="min-h-14 w-full gap-3 whitespace-normal border-2 text-xl font-bold"
          disabled={pending !== null}
          onClick={() => void signIn(provider)}
        >
          {pending === provider ? <LoaderCircle className="size-6 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" /> :
            provider === "apple" ? <Apple className="size-6 shrink-0" aria-hidden="true" /> : <span className="font-display text-2xl" aria-hidden="true">G</span>}
          {pending === provider ? "Signing in…" : `Continue with ${provider === "apple" ? "Apple" : "Google"}`}
        </Button>
      ))}
      {error && <p role="alert" className="break-words text-lg font-semibold text-destructive">{error}</p>}
    </div>
  );
}