import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VideoLauncher } from "@/components/video-launcher";
import { createVideoLink, validateVideoLink, videoInvite } from "@/lib/video-launcher";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Direct video launcher", () => {
  it("opens an external video room synchronously on one explicit tap, never on render", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<VideoLauncher />);
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Start video call" }));
    expect(open).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^https:\/\/meet\.jit\.si\/MedPalScan-[\da-f-]{36}$/), "_blank", "noopener,noreferrer");
  });

  it("creates distinct unpredictable room invitations without account identifiers", () => {
    const first = createVideoLink();
    expect(createVideoLink()).not.toBe(first);
    expect(videoInvite(first)).toBe(`Join my video call: ${first}`);
    expect(new URL(first).search).toBe("");
  });

  it("joins the same invited room instead of creating another room", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<VideoLauncher />);
    fireEvent.change(screen.getByLabelText("Jitsi call link"), { target: { value: "https://meet.jit.si/MedPalScan-invited-room" } });
    fireEvent.click(screen.getByRole("button", { name: "Join video call" }));
    expect(open).toHaveBeenCalledExactlyOnceWith("https://meet.jit.si/MedPalScan-invited-room", "_blank", "noopener,noreferrer");
  });

  it.each(["javascript:alert(1)", "http://meet.jit.si/room-name", "https://meet.jit.si.evil.test/room-name", "https://user:pass@meet.jit.si/room-name", "https://meet.jit.si/room-name?token=secret", "https://meet.jit.si/room-name#config", "https://meet.jit.si/"])("rejects unsafe invitation %s", (url) => {
    expect(() => validateVideoLink(url)).toThrow();
  });

  it("copies precisely the room link for the other participant", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<VideoLauncher />);
    fireEvent.click(screen.getByRole("button", { name: "Start video call" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy call link" }));
    expect(writeText).toHaveBeenCalledExactlyOnceWith((screen.getByLabelText("Your call link") as HTMLInputElement).value);
    vi.unstubAllGlobals();
  });
});