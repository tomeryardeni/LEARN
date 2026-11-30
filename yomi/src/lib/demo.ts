import { addDays, localDate } from "./time";
import type { RawMessage } from "./types";

/**
 * Sample messages for running the app with nothing connected. Their dates are
 * written relative to `now`, so the demo always looks like a normal week.
 */
export function demoMessages(now: Date = new Date()): RawMessage[] {
  const today = localDate(now);
  const dmy = (offset: number) => {
    const [y, m, d] = addDays(today, offset).split("-");
    return `${d}/${m}/${y}`;
  };
  const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();
  const sms = (sender: string, body: string, hoursAgo: number): RawMessage => ({
    source: "sms",
    sender,
    subject: null,
    body,
    receivedAt: ago(hoursAgo),
  });
  const mail = (sender: string, subject: string, body: string, hoursAgo: number): RawMessage => ({
    source: "gmail",
    sender,
    subject,
    body,
    receivedAt: ago(hoursAgo),
  });

  return [
    sms(
      "BUYME",
      `קיבלת מתנה מדנה! שובר BUYME על סך 200 ש"ח. קוד השובר: 4821-7730-1195 בתוקף עד ${dmy(9)}. למימוש: https://buyme.co.il/g/abc123`,
      30,
    ),
    mail(
      '"שופרסל" <gift@shufersal.co.il>',
      "תו הקנייה שלך מוכן",
      `שלום,\nרכשת תו קנייה דיגיטלי בשווי ₪500.\nמספר שובר: SH99812345\nהתו בתוקף עד ${dmy(540)}.\nתודה שקנית אצלנו.`,
      200,
    ),
    sms("MAXGIFT", "נטען עבורך גיפט קארד בסך 150 ₪ לרשת קסטרו. קוד מימוש: GC7H2K9", 96),
    mail(
      '"Wolt" <gifts@wolt.com>',
      "שובר Wolt שקיבלת במתנה",
      `איזה כיף! קיבלת שובר מתנה בשווי ₪100 להזמנה ב-Wolt.\nקוד השובר: WOLT-88KD-21\nבתוקף עד ${dmy(62)}.`,
      50,
    ),
    sms(
      "FOX",
      `FOX: סוף עונה! עד 50% הנחה על כל הקולקציה, רק עד ${dmy(5).slice(0, 5)}. לרכישה: https://fox.co.il/sale להסרה השב הסר`,
      3,
    ),
    mail(
      '"KSP" <news@ksp.co.il>',
      "אוזניות ומחשבים במחירים מטורפים",
      `המבצע הגדול של החורף!\nלפטופ גיימינג החל מ-₪3,990\nאוזניות ב-30% הנחה\nקוד קופון: WINTER26\nהמבצע בתוקף עד ${dmy(2)} או עד גמר המלאי.\nלהסרה מרשימת התפוצה לחצו כאן`,
      20,
    ),
    sms("DOMINOS", "דומינו'ס: 1+1 על כל הפיצות היום בלבד! להזמנות dominos.co.il להסרה השב הסר", 2),
    mail(
      '"ISSTA" <deals@issta.co.il>',
      "טיסות לאירופה החל מ-99$",
      `חופשה בחורף? טיסות ללונדון, פריז ורומא במבצע מיוחד. מלונות ב-25% הנחה. המבצע עד ${dmy(11)}.\nלהסרה מרשימת התפוצה לחצו כאן`,
      26,
    ),
    mail(
      '"סופר-פארם" <club@super-pharm.co.il>',
      "לחברי מועדון: 1+1 על מוצרי טיפוח",
      `מבצע בלעדי לחברי המועדון - 1+1 על כל מוצרי הטיפוח ו-20% הנחה על בשמים. עד ${dmy(4)}.\nלהסרה מרשימת התפוצה לחצו כאן`,
      44,
    ),
    mail(
      '"IKEA" <news@ikea.co.il>',
      "מבצע על ספות ומזרנים",
      `עד 30% הנחה על ספות, מיטות ומזרנים נבחרים. המבצע בתוקף עד ${dmy(13)}.\nלהסרה מרשימת התפוצה לחצו כאן`,
      70,
    ),
    mail(
      '"חברת החשמל" <bills@iec.co.il>',
      "חשבון החשמל התקופתי שלך",
      `לקוח יקר,\nחשבון החשמל התקופתי שלך מוכן.\nסכום לתשלום: 412.60 ש"ח\nלתשלום עד ${dmy(3)}\nלצפייה בחשבונית היכנסו לאזור האישי.`,
      75,
    ),
    mail(
      '"עיריית תל אביב-יפו" <arnona@tel-aviv.gov.il>',
      "חשבון ארנונה דו-חודשי",
      `שלום,\nחשבון הארנונה הדו-חודשי שלך.\nסכום לתשלום: 1,284.00 ש"ח\nלתשלום עד ${dmy(16)}.`,
      120,
    ),
    mail(
      '"Wolt" <info@wolt.com>',
      "קבלה על ההזמנה שלך",
      'תודה על ההזמנה!\nחשבונית מס קבלה מספר 55123\nסה"כ: ₪86.00\nשולם בכרטיס אשראי.',
      18,
    ),
    sms("MAX", 'בכרטיסך המסתיים ב-4321 בוצעה עסקה בסופר פארם בסך 149.90 ש"ח.', 5),
    sms("MAX", 'בכרטיסך המסתיים ב-4321 בוצעה עסקה ברמי לוי בסך 386.20 ש"ח.', 52),
    sms("MAX", 'בכרטיסך המסתיים ב-4321 בוצעה עסקה בפז בסך 250.00 ש"ח.', 100),
    sms(
      "ISRAELPOST",
      `חבילתך ממתינה לאיסוף בסניף דואר רמת אביב. מספר מעקב: RR123456789IL. ניתן לאסוף עד ${dmy(6)}.`,
      28,
    ),
    sms("0523334444", "שלום, שליח מחברת צ'יטה. המשלוח שלך יגיע היום בין 14:00 ל-18:00.", 1),
    sms(
      "Maccabi",
      `תזכורת: נקבע לך תור לד"ר כהן, רופא משפחה, בתאריך ${dmy(1)} בשעה 10:30 במרפאת רמת אביב. לאישור הגעה השב 1.`,
      22,
    ),
    sms("0549998877", `היי, המוסך כאן. קבעת תור לטסט בתאריך ${dmy(0)} בשעה 16:00. נתראה!`, 46),
    mail(
      '"Eventim" <tickets@eventim.co.il>',
      "הכרטיסים שלך להופעה של שלמה ארצי",
      `ההזמנה אושרה!\nשלמה ארצי - היכל התרבות תל אביב\nבתאריך ${dmy(7)} בשעה 21:00\nשורה 12, מושב 8\n2 כרטיסים, סה"כ ₪598`,
      140,
    ),
    mail(
      '"EL AL" <noreply@elal.co.il>',
      "אישור הזמנה - טיסה LY315 ללונדון",
      `שלום,\nהטיסה שלך: LY315 תל אביב (TLV) - לונדון (LHR)\nתאריך: ${dmy(24)} המראה 06:50\nצ'ק אין באתר נפתח 24 שעות לפני הטיסה.`,
      300,
    ),
    sms("אמא", "מתי אתה מגיע לארוחת שישי? אבא מכין חמין", 4),
    sms("0501234567", "אחי אתה בא היום לכדורגל?", 6),
    mail(
      '"GitHub" <noreply@github.com>',
      "[repo] New sign-in from Chrome on Mac",
      "We noticed a new sign-in to your account.",
      60,
    ),
  ];
}
