import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmergencyBanner } from "@/components/app-shell";
import { openEmergencyDialler } from "@/lib/emergency-call";

vi.mock("@/lib/emergency-call", () => ({ openEmergencyDialler: vi.fn() }));

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("Selected-country emergency calls", () => {
  it("dials Singapore 995 and then Australia 000 when chosen", () => {
    render(<EmergencyBanner />);
    const picker = screen.getByRole("combobox");
    fireEvent.change(picker, { target: { value: "SG" } });
    expect(screen.getByRole("link", { name: "Call emergency services on 995" })).toHaveAttribute("href", "tel:995");
    fireEvent.change(picker, { target: { value: "AU" } });
    expect(screen.getByRole("link", { name: "Call emergency services on 000" })).toHaveAttribute("href", "tel:000");
  });

  it("hands Singapore 995 to the phone immediately when tapped", () => {
    render(<EmergencyBanner />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "SG" } });
    fireEvent.click(screen.getByRole("link", { name: "Call emergency services on 995" }));
    expect(openEmergencyDialler).toHaveBeenCalledExactlyOnceWith("995");
  });

  it("hands Australia 000 to the phone after changing country, preserving leading zeroes", () => {
    render(<EmergencyBanner />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "SG" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "AU" } });
    fireEvent.click(screen.getByRole("link", { name: "Call emergency services on 000" }));
    expect(openEmergencyDialler).toHaveBeenCalledExactlyOnceWith("000");
  });

  it("keeps a manual country when an earlier location request fails", () => {
    let fail: PositionErrorCallback | undefined;
    Object.defineProperty(window.navigator, "geolocation", { configurable: true, get: () => ({
      getCurrentPosition: vi.fn((_success, error) => { fail = error; }),
      watchPosition: vi.fn(), clearWatch: vi.fn(),
    }) });
    render(<EmergencyBanner />);
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "GB" } });
    fail?.({ code: 1, message: "Denied", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
    expect(screen.getByRole("link", { name: "Call emergency services on 999" })).toHaveAttribute("href", "tel:999");
  });
});