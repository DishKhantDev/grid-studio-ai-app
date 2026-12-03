"use client";

import { CircleAlert } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Form } from "react-aria-components";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { authClient } from "@/lib/auth-client";
import { safeNextPath } from "@/lib/safe-next-path";

/** Maps Better Auth error codes from the sign-in redirect to plain-language messages. */
const ERROR_MESSAGES: Record<string, string> = {
  unable_to_create_user:
    "This Google account isn't on the approved list. Ask your admin to add your email.",
  unable_to_create_session:
    "This account no longer has access. Ask your admin if you think this is a mistake.",
  access_denied: "Google sign-in was cancelled.",
};
const FALLBACK_ERROR = "Sign-in didn't work. Please try again.";

/** Only same-site paths are allowed as a return address, never another site. */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z"
      />
    </svg>
  );
}

type SignInFormProps = { googleEnabled: boolean; devLoginEnabled: boolean };

export function SignInForm({ googleEnabled, devLoginEnabled }: SignInFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));
  const errorCode = searchParams.get("error");

  const [error, setError] = useState<string | null>(
    errorCode ? (ERROR_MESSAGES[errorCode] ?? FALLBACK_ERROR) : null,
  );
  const [pending, setPending] = useState<"google" | "dev" | null>(null);

  async function signInWithGoogle() {
    setError(null);
    setPending("google");
    const { error: signInError } = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
      errorCallbackURL: "/sign-in",
    });
    // On success the browser leaves this page; only failures come back here.
    if (signInError) {
      setPending(null);
      setError(signInError.message ?? FALLBACK_ERROR);
    }
  }

  async function signInWithPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    setPending("dev");
    const { error: signInError } = await authClient.signIn.email({
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    });
    if (signInError) {
      setPending(null);
      setError(signInError.message ?? FALLBACK_ERROR);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md bg-danger-soft px-3 py-2.5 text-base text-danger"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {googleEnabled ? (
        <Button
          size="lg"
          className="w-full"
          onPress={signInWithGoogle}
          isPending={pending === "google"}
          isDisabled={pending === "dev"}
        >
          <GoogleIcon />
          Continue with Google
        </Button>
      ) : (
        !devLoginEnabled && (
          <p className="text-base text-ink-muted">
            Google sign-in isn&apos;t configured yet. Ask your admin to finish setup.
          </p>
        )
      )}

      {devLoginEnabled && (
        <Form
          onSubmit={signInWithPassword}
          className="flex flex-col gap-4 rounded-lg border border-dashed border-line-strong p-4"
        >
          <p className="text-sm font-medium text-warning">
            Development sign-in (not available in production)
          </p>
          <TextField label="Email" name="email" type="email" autoComplete="username" isRequired />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            isRequired
          />
          <Button
            type="submit"
            variant="primary"
            isPending={pending === "dev"}
            isDisabled={pending === "google"}
          >
            Sign in
          </Button>
        </Form>
      )}
    </div>
  );
}
