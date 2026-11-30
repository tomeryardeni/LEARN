"use client";

import { useActionState } from "react";
import { loginAction, type FormState } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});

  return (
    <form action={action} className="space-y-3">
      <label htmlFor="password" className="block text-sm font-medium text-ink-2">
        סיסמה
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        aria-describedby={state.error ? "login-error" : undefined}
        className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-base"
      />
      {state.error ? (
        <p id="login-error" role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-xl bg-accent text-base font-semibold text-accent-ink disabled:opacity-60"
      >
        {pending ? "נכנס…" : "כניסה"}
      </button>
    </form>
  );
}
