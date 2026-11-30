import { redirect } from "next/navigation";
import { BottomNav } from "@/components/BottomNav";
import { isSignedIn } from "@/lib/auth";
import { isDemo } from "@/lib/store";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!(await isSignedIn())) redirect("/login");

  return (
    <>
      {isDemo() ? (
        <p className="bg-ink px-4 py-1.5 pt-[calc(env(safe-area-inset-top)+0.375rem)] text-center text-[13px] text-bg">
          מצב הדגמה: ההודעות כאן הן דוגמאות, לא שלך
        </p>
      ) : null}
      <main className="mx-auto min-h-dvh max-w-xl px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+6.5rem)]">
        {children}
      </main>
      <BottomNav />
    </>
  );
}
