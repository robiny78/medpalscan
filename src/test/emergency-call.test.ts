import { afterEach, describe, expect, it, vi } from "vitest";
import { openEmergencyDialler } from "@/lib/emergency-call";

afterEach(() => vi.unstubAllGlobals());

describe("Native emergency phone handoff", () => {
  it("navigates directly to Singapore's tel:995 without opening another window", () => {
    const location = { href: "https://medpalscan.lovable.app/" };
    vi.stubGlobal("window", { location });
    openEmergencyDialler("995");
    expect(location.href).toBe("tel:995");
  });

  it("preserves Australia's 000 in the phone URL", () => {
    const location = { href: "https://medpalscan.lovable.app/" };
    vi.stubGlobal("window", { location });
    openEmergencyDialler("000");
    expect(location.href).toBe("tel:000");
  });
});