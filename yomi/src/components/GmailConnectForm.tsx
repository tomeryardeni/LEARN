"use client";

import { useActionState } from "react";
import { connectGmailAction, syncNowAction, type FormState } from "@/app/actions";

const input = "h-11 w-full rounded-xl border border-line bg-bg px-3.5 text-[15px] placeholder:text-muted";

export function GmailConnectForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(connectGmailAction, {});

  return (
    <form action={action} className="space-y-2.5">
      <label className="block">
        <span className="mb-1 block text-sm text-ink-2">כתובת ה-Gmail</span>
        <input name="email" type="email" required dir="ltr" autoComplete="email" placeholder="name@gmail.com" className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-ink-2">סיסמת האפליקציה מגוגל</span>
        <input
          name="password"
          type="password"
          required
          dir="ltr"
          autoComplete="off"
          placeholder="16 אותיות"
          className={input}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-xl bg-accent text-[15px] font-semibold text-accent-ink disabled:opacity-60"
      >
        {pending ? "מתחבר ומייבא…" : "חיבור"}
      </button>
      <p role="status" className={`text-sm leading-relaxed ${state.error ? "text-danger" : "text-ok"}`}>
        {state.error ?? state.notice}
      </p>
    </form>
  );
}

export function SyncNowButton() {
  const [state, action, pending] = useActionState<FormState, FormData>(syncNowAction, {});

  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button
        type="submit"
        disabled={pending}
        className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-60"
      >
        {pending ? "מסנכרן…" : "סנכרון עכשיו"}
      </button>
      <p role="status" className={`text-sm ${state.error ? "text-danger" : "text-ok"}`}>
        {state.error ?? state.notice}
      </p>
    </form>
  );
}
