import { useEffect, useState } from "react";

// Keeps values alive across tab switches (in memory) and page reloads (sessionStorage) for this browser tab only.
const memory = new Map<string, unknown>();

export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial));
  useEffect(() => {
    if (memory.has(key)) return;
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw != null) setValue(JSON.parse(raw) as T);
    } catch { /* ignore */ }
  }, [key]);
  useEffect(() => {
    memory.set(key, value);
    try { window.sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  }, [key, value]);
  return [value, setValue] as const;
}
