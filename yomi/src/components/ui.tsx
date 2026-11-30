import { Settings, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-[15px] text-muted">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {children}
        <Link
          href="/settings"
          aria-label="הגדרות וחיבורים"
          className="grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <Settings className="size-[22px]" strokeWidth={1.9} aria-hidden />
        </Link>
      </div>
    </header>
  );
}

export function Section({
  title,
  count,
  href,
  hrefLabel,
  children,
}: {
  title: string;
  count?: number;
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-baseline justify-between px-1">
        <h2 className="text-[13px] font-semibold tracking-wide text-muted">
          {title}
          {count !== undefined ? <span className="ms-1.5 font-normal">{count}</span> : null}
        </h2>
        {href ? (
          <Link href={href} className="text-[13px] font-medium text-accent">
            {hrefLabel ?? "הכול"}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface ${className}`}>{children}</div>;
}

export function Empty({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <Icon className="mx-auto mb-3 size-7 text-muted" strokeWidth={1.6} aria-hidden />
      <p className="font-medium text-ink-2">{title}</p>
      {hint ? <p className="mx-auto mt-1 max-w-[32ch] text-sm text-muted">{hint}</p> : null}
    </div>
  );
}

export function Chip({ children, tone, className = "" }: { children: ReactNode; tone?: string; className?: string }) {
  return (
    <span
      className={`${tone ? `tone-${tone} bg-tone/12 text-tone` : "bg-surface-2 text-ink-2"} inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] leading-5 font-medium whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  );
}
