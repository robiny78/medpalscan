import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VideoLauncher } from "@/components/video-launcher";
import { createWhatsAppLink } from "@/lib/video-launcher";
import * as phoneContacts from "@/lib/phone-contacts";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("WhatsApp video launcher", () => {
  it("requests only one contact's phone numbers after a tap and does not automatically open WhatsApp", async () => {
    const select = vi.fn().mockResolvedValue([{ tel: ["+65 8123 4567"] }]);
    vi.spyOn(phoneContacts, "getPhoneContacts").mockReturnValue({ select });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<VideoLauncher />);
    expect(select).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Choose from phone contacts" }));
    await waitFor(() => expect(screen.getByLabelText("Their WhatsApp number (with country code)")).toHaveValue("+65 8123 4567"));
    expect(select).toHaveBeenCalledExactlyOnceWith(["tel"], { multiple: false });
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open WhatsApp chat" }));
    expect(open).toHaveBeenCalledExactlyOnceWith("https://wa.me/6581234567", "_blank", "noopener,noreferrer");
    cleanup();
    render(<VideoLauncher />);
    expect(screen.getByLabelText("Their WhatsApp number (with country code)")).toHaveValue("");
  });

  it("lets the user select which of a contact's phone numbers to use", async () => {
    const select = vi.fn().mockResolvedValue([{ tel: ["+65 8123 4567", "+65 8765 4321"] }]);
    vi.spyOn(phoneContacts, "getPhoneContacts").mockReturnValue({ select });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<VideoLauncher />);
    fireEvent.click(screen.getByRole("button", { name: "Choose from phone contacts" }));
    fireEvent.click(await screen.findByRole("radio", { name: "+65 8765 4321" }));
    fireEvent.click(screen.getByRole("button", { name: "Open WhatsApp chat" }));
    expect(open).toHaveBeenCalledExactlyOnceWith("https://wa.me/6587654321", "_blank", "noopener,noreferrer");
  });

  it("keeps the previous number when contact selection is cancelled", async () => {
    const select = vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError"));
    vi.spyOn(phoneContacts, "getPhoneContacts").mockReturnValue({ select });
    render(<VideoLauncher />);
    fireEvent.change(screen.getByLabelText("Their WhatsApp number (with country code)"), { target: { value: "+65 8123 4567" } });
    fireEvent.click(screen.getByRole("button", { name: "Choose from phone contacts" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Choose from phone contacts" })).toBeEnabled());
    expect(screen.getByLabelText("Their WhatsApp number (with country code)")).toHaveValue("+65 8123 4567");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not guess a country code for a local contact number", async () => {
    vi.spyOn(phoneContacts, "getPhoneContacts").mockReturnValue({ select: vi.fn().mockResolvedValue([{ tel: ["081234567"] }]) });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<VideoLauncher />);
    fireEvent.click(screen.getByRole("button", { name: "Choose from phone contacts" }));
    await waitFor(() => expect(screen.getByLabelText("Their WhatsApp number (with country code)")).toHaveValue("081234567"));
    fireEvent.click(screen.getByRole("button", { name: "Open WhatsApp chat" }));
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeVisible();
  });

  it("handles permission failure without losing manual entry", async () => {
    vi.spyOn(phoneContacts, "getPhoneContacts").mockReturnValue({ select: vi.fn().mockRejectedValue(new Error("Denied")) });
    render(<VideoLauncher />);
    fireEvent.click(screen.getByRole("button", { name: "Choose from phone contacts" }));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByLabelText("Their WhatsApp number (with country code)")).toBeEnabled();
  });

  it("provides manual and WhatsApp fallbacks without contact access on unsupported browsers", () => {
    vi.spyOn(phoneContacts, "getPhoneContacts").mockReturnValue(undefined);
    render(<VideoLauncher />);
    expect(screen.queryByRole("button", { name: "Choose from phone contacts" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open WhatsApp" })).toBeEnabled();
    expect(screen.getByLabelText("Their WhatsApp number (with country code)")).toHaveValue("");
  });

  it("uses only the first selected contact and deduplicates its numbers", () => {
    expect(phoneContacts.contactPhoneNumbers([{ tel: [" +65 8123 4567 ", "", "+65 8123 4567"] }, { tel: ["+65 8765 4321"] }])).toEqual(["+65 8123 4567"]);
  });

  it("handles a contact without a phone number", async () => {
    vi.spyOn(phoneContacts, "getPhoneContacts").mockReturnValue({ select: vi.fn().mockResolvedValue([{}]) });
    render(<VideoLauncher />);
    fireEvent.click(screen.getByRole("button", { name: "Choose from phone contacts" }));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByLabelText("Their WhatsApp number (with country code)")).toHaveValue("");
  });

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