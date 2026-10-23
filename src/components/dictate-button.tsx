import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDictation } from "@/hooks/use-dictation";

/** Large "Speak" button for voice typing. Hidden when the browser has no speech-to-text. */
export function DictateButton({ onText, what }: { onText: (text: string) => void; what: string }) {
  const d = useDictation(onText);
  if (!d.supported) return null;
  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        aria-pressed={d.listening}
        aria-label={d.listening ? "Stop voice typing" : `Speak your ${what}`}
        onClick={() => (d.listening ? d.stop() : d.start())}
        className={d.listening ? "min-h-14 gap-2 border-2 border-destructive text-lg font-bold" : "min-h-14 gap-2 border-2 text-lg font-bold"}
      >
        {d.listening ? <Square className="size-5" /> : <Mic className="size-5" />}
        {d.listening ? "Listening… tap to stop" : "Speak"}
      </Button>
      {d.error && <p role="alert" className="text-base font-semibold text-destructive">{d.error}</p>}
    </div>
  );
}
