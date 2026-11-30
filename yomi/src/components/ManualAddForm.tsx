"use client";

import { useActionState } from "react";
import { addManualAction, type FormState } from "@/app/actions";

export function ManualAddForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addManualAction, {});

  return (
    <form action={action} className="space-y-2.5">
      <input
        name="sender"
        placeholder="מי שלח (לא חובה)"
        aria-label="שם השולח"
        className="h-11 w-full rounded-xl border border-line bg-bg px-3.5 text-[15px] placeholder:text-muted"
      />
      <textarea
        name="body"
        required
        rows={4}
        placeholder="הדבקת תוכן ההודעה"
        aria-label="תוכן ההודעה"
        className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-[15px] placeholder:text-muted"
      />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-60"
        >
          {pending ? "מסווג…" : "הוספה וסיווג"}
        </button>
        <p role="status" className={`text-sm ${state.error ? "text-danger" : "text-ok"}`}>
          {state.error ?? state.notice}
        </p>
      </div>
    </form>
  );
}
