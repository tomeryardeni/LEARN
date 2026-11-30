import {
  BadgePercent,
  CalendarClock,
  CreditCard,
  Mail,
  MessageCircle,
  Music,
  Package,
  Plane,
  Receipt,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "@/lib/types";

const ICONS: Record<Category, LucideIcon> = {
  coupon: Ticket,
  deal: BadgePercent,
  bill: Receipt,
  money: CreditCard,
  delivery: Package,
  appointment: CalendarClock,
  event: Music,
  travel: Plane,
  otp: Mail,
  personal: MessageCircle,
  other: Mail,
};

/** The category's icon on a tinted tile. */
export function CategoryIcon({ category, size = "md" }: { category: Category; size?: "sm" | "md" }) {
  const Icon = ICONS[category];
  const box = size === "sm" ? "size-8 rounded-lg" : "size-10 rounded-xl";
  return (
    <span className={`tone-${category} ${box} grid shrink-0 place-items-center bg-tone/12 text-tone`} aria-hidden>
      <Icon className={size === "sm" ? "size-4" : "size-5"} strokeWidth={2} />
    </span>
  );
}
