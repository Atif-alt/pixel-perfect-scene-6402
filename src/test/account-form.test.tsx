import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AccountForm } from "@/features/documents/account-form";
const { signUp } = vi.hoisted(() => ({ signUp: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signUp } } }));
vi.mock("@/features/documents/demo-auth", () => ({
  DEMO_USERS: ["Atif", "Sara", "Alex"],
  useDemoAuth: () => ({ switchUser: vi.fn() }),
}));
describe("Email-only signup", () => {
  it("does not treat an unconfirmed signup as logged in or request a name", async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    const success = vi.fn();
    render(<AccountForm onSuccess={success} />);
    fireEvent.click(screen.getByRole("button", { name: "Create account", exact: true }));
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "new@docspace.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password-for-test" } });
    fireEvent.submit(
      screen.getByRole("button", { name: "Create account", exact: true }).closest("form") ??
        document.createElement("form"),
    );
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(signUp).toHaveBeenCalledWith({
      email: "new@docspace.test",
      password: "password-for-test",
      options: { emailRedirectTo: window.location.origin },
    });
    await screen.findByText("Check your email to confirm your account, then sign in.");
    expect(success).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/name/i)).toBeNull();
  });
});
