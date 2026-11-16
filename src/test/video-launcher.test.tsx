import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VideoLauncher } from "@/components/video-launcher";
import { createWhatsAppLink } from "@/lib/video-launcher";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("WhatsApp video launcher", () => {
  it("opens only the chosen chat on an explicit tap without sending health data", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<VideoLauncher />);
    expect(open).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Their WhatsApp number (with country code)"), { target: { value: "+65 8123 4567" } });
    fireEvent.click(screen.getByRole("button", { name: "Open WhatsApp chat" }));
    expect(open).toHaveBeenCalledExactlyOnceWith("https://wa.me/6581234567", "_blank", "noopener,noreferrer");
  });

  it.each(["+65 8123 4567", "6581234567", "+65 (8123)-4567"])("normalizes international phone formatting %s", (number) => {
    expect(createWhatsAppLink(number)).toBe("https://wa.me/6581234567");
  });

  it.each(["", "081234567", "123", "+1234567890123456", "javascript:alert(1)", "https://wa.me/6581234567", "6581234567?text=health", "65abc81234567"])("rejects invalid or injected number %s", (number) => {
    expect(() => createWhatsAppLink(number)).toThrow();
  });

  it("does not launch when number validation fails", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<VideoLauncher />);
    fireEvent.change(screen.getByLabelText("Their WhatsApp number (with country code)"), { target: { value: "081234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Open WhatsApp chat" }));
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeVisible();
  });
});