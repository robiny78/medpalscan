import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SocialSignIn } from "@/components/social-sign-in";

const mocks = vi.hoisted(() => ({ oauth: vi.fn(), getUser: vi.fn() }));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth: mocks.oauth } } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser } } }));

afterEach(cleanup);
beforeEach(() => { vi.resetAllMocks(); });

describe("Apple and Google account access", () => {
  it.each(["Apple", "Google"])("validates the user before completing %s sign-in", async (name) => {
    mocks.oauth.mockResolvedValue({ redirected: false });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "confirmed-user" } }, error: null });
    const done = vi.fn();
    render(<SocialSignIn onSignedIn={done} />);
    fireEvent.click(screen.getByRole("button", { name: `Continue with ${name}` }));
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(mocks.oauth).toHaveBeenCalledWith(name.toLowerCase(), expect.objectContaining({ redirect_uri: window.location.origin }));
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("leaves full-page redirects to the provider without navigating to private data", async () => {
    mocks.oauth.mockResolvedValue({ redirected: true });
    const done = vi.fn();
    render(<SocialSignIn onSignedIn={done} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Apple" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Continue with Apple" })).toBeEnabled());
    expect(done).not.toHaveBeenCalled();
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("allows another attempt after provider cancellation", async () => {
    mocks.oauth.mockResolvedValue({ error: new Error("Sign-in cancelled") });
    const done = vi.fn();
    render(<SocialSignIn onSignedIn={done} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    await screen.findByRole("alert");
    expect(done).not.toHaveBeenCalled();
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  });

  it("does not complete sign-in without a verified user", async () => {
    mocks.oauth.mockResolvedValue({ redirected: false });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    const done = vi.fn();
    render(<SocialSignIn onSignedIn={done} />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Apple" }));
    await screen.findByRole("alert");
    expect(done).not.toHaveBeenCalled();
  });
});