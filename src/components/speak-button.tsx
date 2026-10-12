import { useEffect, useState } from "react";
import { Volume2, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speak, stopSpeaking } from "@/lib/speech";

export function SpeakButton({ text, label = "Read aloud" }: { text: string; label?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => () => stopSpeaking(), []);
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="min-h-12 gap-2 border-2 text-base font-bold"
      onClick={() => {
        if (on) {
          stopSpeaking();
          setOn(false);
          return;
        }
        if (speak(text)) {
          setOn(true);
          const check = setInterval(() => {
            if (!window.speechSynthesis.speaking) {
              setOn(false);
              clearInterval(check);
            }
          }, 400);
        }
      }}
      aria-label={on ? "Stop reading" : label}
    >
      {on ? <Square className="size-5" /> : <Volume2 className="size-5" />}
      {on ? "Stop" : label}
    </Button>
  );
}
