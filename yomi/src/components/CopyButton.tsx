"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** A code shown left-to-right, with one tap to copy it. */
export function CopyButton({ value, label = "העתקה" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be refused; the code stays visible to copy by hand.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`${label}: ${value}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-bg px-2.5 py-1 font-mono text-[13px] text-ink transition-colors hover:border-ink-2"
    >
      <span dir="ltr" className="truncate">
        {value}
      </span>
      {copied ? (
        <Check className="size-3.5 shrink-0 text-ok" aria-hidden />
      ) : (
        <Copy className="size-3.5 shrink-0 text-muted" aria-hidden />
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? "הועתק" : ""}
      </span>
    </button>
  );
}
