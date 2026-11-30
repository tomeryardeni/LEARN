"use client";

import { CalendarDays, Inbox, Sun, Tag, Ticket } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "היום", icon: Sun },
  { href: "/messages", label: "הודעות", icon: Inbox },
  { href: "/coupons", label: "קופונים", icon: Ticket },
  { href: "/deals", label: "מבצעים", icon: Tag },
  { href: "/upcoming", label: "לוח", icon: CalendarDays },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="ניווט ראשי"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul className="mx-auto flex max-w-xl">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] leading-none transition-colors ${
                  active ? "font-semibold text-accent" : "text-muted hover:text-ink-2"
                }`}
              >
                <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
