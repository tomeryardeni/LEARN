import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/LoginForm";
import { authMode, isSignedIn } from "@/lib/auth";

export default async function LoginPage() {
  await connection();
  const mode = authMode();
  if (mode !== "locked" && (await isSignedIn())) redirect("/");

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 pb-16">
      <h1 className="text-4xl font-extrabold tracking-tight">יומי</h1>
      <p className="mt-1 mb-8 text-muted">כל ההודעות, הקופונים והתוכניות שלך במקום אחד</p>
      {mode === "locked" ? (
        <p role="alert" className="rounded-xl border border-line bg-surface p-4 text-sm leading-relaxed text-ink-2">
          האפליקציה מחוברת למסד נתונים אבל לא הוגדרה לה סיסמה, ולכן היא נעולה. יש להגדיר את משתנה הסביבה{" "}
          <code dir="ltr" className="font-mono">
            APP_PASSWORD
          </code>{" "}
          ולפרוס מחדש.
        </p>
      ) : (
        <LoginForm />
      )}
    </main>
  );
}
