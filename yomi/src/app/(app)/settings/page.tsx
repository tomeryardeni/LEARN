import { ChevronLeft } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { CopyButton } from "@/components/CopyButton";
import { ManualAddForm } from "@/components/ManualAddForm";
import { Card, Section } from "@/components/ui";
import { authedStore, authMode } from "@/lib/auth";
import { aiAvailable, aiModel } from "@/lib/classify";
import { gmailScript } from "@/lib/gmail-script";
import { SOURCE_LABEL } from "@/lib/labels";
import { isDemo } from "@/lib/store";
import { formatShortDay, localDate, localTime } from "@/lib/time";
import type { Source } from "@/lib/types";

function Row({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <span className="text-ink-2">{label}</span>
      <span className={`text-end text-sm font-medium ${ok === undefined ? "" : ok ? "text-ok" : "text-warn"}`}>
        {value}
      </span>
    </div>
  );
}

const steps = "list-decimal space-y-2 ps-5 text-[15px] leading-relaxed text-ink-2";

export default async function SettingsPage() {
  const store = await authedStore();
  const stats = await store.sourceStats();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocol = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const url = `${protocol}://${host}/api/ingest`;
  const token = process.env.INGEST_TOKEN;

  const last = (source: Source) => {
    const stat = stats.find((s) => s.source === source);
    if (!stat?.lastReceivedAt) return { text: "עדיין לא התקבלו הודעות", ok: false };
    const day = localDate(stat.lastReceivedAt);
    return {
      text: `${stat.count} הודעות · אחרונה ${formatShortDay(day)} ${localTime(stat.lastReceivedAt)}`,
      ok: true,
    };
  };
  const sms = last("sms");
  const gmail = last("gmail");

  return (
    <>
      <header className="mb-5 flex items-center gap-2">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">הגדרות וחיבורים</h1>
        <Link href="/" className="ms-auto inline-flex items-center text-sm text-accent">
          חזרה
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      </header>

      <Section title="מצב החיבורים">
        <Card className="divide-y divide-line">
          <Row label={SOURCE_LABEL.sms} value={sms.text} ok={sms.ok} />
          <Row label={SOURCE_LABEL.gmail} value={gmail.text} ok={gmail.ok} />
          <Row
            label="סיווג בעזרת AI"
            value={aiAvailable() ? `פעיל (${aiModel()})` : "כבוי: סיווג לפי כללים בלבד"}
            ok={aiAvailable()}
          />
          <Row label="אחסון" value={isDemo() ? "הדגמה, לא נשמר" : "מסד נתונים מחובר"} ok={!isDemo()} />
        </Card>
      </Section>

      <Section title="הוספת הודעה ביד">
        <Card className="p-4">
          <p className="mb-3 text-sm text-muted">
            אפשר להדביק כאן הודעה כדי לראות איך היא מסווגת, או כדי להוסיף שובר שלא הגיע דרך החיבורים.
          </p>
          <ManualAddForm />
        </Card>
      </Section>

      <Section title="כתובת וטוקן לקליטת הודעות">
        <Card className="space-y-3 p-4">
          <div>
            <p className="mb-1.5 text-sm text-muted">כתובת</p>
            <CopyButton value={url} label="העתקת הכתובת" />
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted">טוקן</p>
            {token ? (
              <details>
                <summary className="text-sm font-medium text-accent">הצגת הטוקן</summary>
                <div className="mt-2">
                  <CopyButton value={token} label="העתקת הטוקן" />
                </div>
              </details>
            ) : (
              <p className="text-sm text-warn">
                לא הוגדר. בלי משתנה הסביבה{" "}
                <code dir="ltr" className="font-mono">
                  INGEST_TOKEN
                </code>{" "}
                האפליקציה לא מקבלת הודעות מבחוץ.
              </p>
            )}
          </div>
        </Card>
      </Section>

      <Section title="חיבור SMS מהאייפון">
        <Card className="p-4">
          <p className="mb-3 text-[15px] leading-relaxed text-ink-2">
            אפל לא מאפשרת לאפליקציות לקרוא את תיבת ה-SMS. הדרך העוקפת היא אוטומציה באפליקציית ״קיצורים״ שמעבירה ליומי כל
            הודעה שמגיעה.
          </p>
          <ol className={steps}>
            <li>באפליקציית קיצורים: לשונית ״אוטומציה״, הוספה, ובחירה ב״הודעה״.</li>
            <li>
              בתנאי ״ההודעה מכילה״ יש להזין טקסט שמופיע בהודעות שרוצים להעביר, או לבחור שולחים. לסמן ״הפעלה מיידית״ כדי
              שהאוטומציה תרוץ בלי לשאול.
            </li>
            <li>
              להוסיף את הפעולה ״קבלת תוכן של כתובת URL״ עם הכתובת שלמעלה, שיטה POST, כותרת בשם{" "}
              <code dir="ltr" className="font-mono text-[13px]">
                Authorization
              </code>{" "}
              שערכה{" "}
              <code dir="ltr" className="font-mono text-[13px]">
                Bearer
              </code>{" "}
              ואחריו הטוקן.
            </li>
            <li>
              בגוף הבקשה (JSON) שלושה שדות:{" "}
              <code dir="ltr" className="font-mono text-[13px]">
                source
              </code>{" "}
              עם הערך sms,{" "}
              <code dir="ltr" className="font-mono text-[13px]">
                sender
              </code>{" "}
              עם שולח ההודעה מתוך ״קלט הקיצור״, ו-
              <code dir="ltr" className="font-mono text-[13px]">
                body
              </code>{" "}
              עם תוכן ההודעה.
            </li>
            <li>לשלוח לעצמך הודעת בדיקה ולוודא שהיא מופיעה במסך ההודעות.</li>
          </ol>
          <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm leading-relaxed text-ink-2">
            השלבים האלה לא נבדקו על מכשיר: שמות השדות והאפשרויות משתנים בין גרסאות iOS, וייתכן שהתנאי ״ההודעה מכילה״ לא
            מאפשר לתפוס את כל ההודעות בבת אחת. אם משהו לא תואם למה שמופיע אצלך, נתאים את ההוראות.
          </p>
        </Card>
      </Section>

      <Section title="חיבור Gmail">
        <Card className="p-4">
          <p className="mb-3 text-[15px] leading-relaxed text-ink-2">
            סקריפט קטן שרץ בתוך חשבון הגוגל שלך ושולח ליומי כל 10 דקות את המיילים החדשים. האפליקציה לא מחזיקה סיסמה או
            הרשאה ל-Gmail.
          </p>
          <ol className={steps}>
            <li>
              לפתוח את{" "}
              <span dir="ltr" className="font-mono text-[13px]">
                script.google.com
              </span>{" "}
              וליצור פרויקט חדש.
            </li>
            <li>למחוק את הקוד שמופיע ולהדביק במקומו את הסקריפט שלמטה.</li>
            <li>לבחור בפונקציה install, ללחוץ ״הפעלה״ ולאשר את בקשת הגישה.</li>
          </ol>
          {token ? (
            <details className="mt-3">
              <summary className="text-sm font-medium text-accent">הצגת הסקריפט (כולל הטוקן)</summary>
              <div className="mt-2">
                <CopyButton value={gmailScript(url, token)} label="העתקת הסקריפט" />
              </div>
              <pre
                dir="ltr"
                className="mt-2 max-h-72 overflow-auto rounded-xl bg-surface-2 p-3 text-left font-mono text-xs leading-relaxed"
              >
                {gmailScript(url, token)}
              </pre>
            </details>
          ) : (
            <p className="mt-3 text-sm text-warn">הסקריפט יוצג כאן אחרי שיוגדר טוקן.</p>
          )}
          <p className="mt-3 text-sm leading-relaxed text-muted">
            הסקריפט שולח עד 6,000 תווים מכל מייל, חוץ ממיילים מהקטגוריות ״רשתות חברתיות״ ו״פורומים״. אפשר לצמצם את זה
            בשורת FILTER שבתחילת הסקריפט.
          </p>
        </Card>
      </Section>

      {authMode() === "password" ? (
        <form action={logoutAction} className="mb-4">
          <button type="submit" className="h-11 w-full rounded-xl border border-line text-[15px] font-medium text-ink-2">
            יציאה
          </button>
        </form>
      ) : null}
    </>
  );
}
