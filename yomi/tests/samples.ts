import type { RawMessage } from "@/lib/types";

/** Monday 30 November 2026, 09:15 in Israel. */
export const NOW = "2026-11-30T07:15:00.000Z";

const sms = (sender: string, body: string, receivedAt = NOW): RawMessage => ({
  source: "sms",
  sender,
  subject: null,
  body,
  receivedAt,
});
const mail = (sender: string, subject: string, body: string, receivedAt = NOW): RawMessage => ({
  source: "gmail",
  sender,
  subject,
  body,
  receivedAt,
});

export const samples = {
  buyme: sms(
    "BUYME",
    'קיבלת מתנה מדנה! שובר BUYME על סך 200 ש"ח. קוד השובר: 4821-7730-1195 בתוקף עד 31/12/2027. למימוש: https://buyme.co.il/g/abc123',
  ),
  giftCardMail: mail(
    '"שופרסל" <gift@shufersal.co.il>',
    "תו הקנייה שלך מוכן",
    'שלום תומר,\nרכשת תו קנייה דיגיטלי בשווי ₪500.\nמספר שובר: SH99812345\nהתו בתוקף עד 15.06.2028.\nתודה שקנית אצלנו.',
  ),
  couponNoExpiry: sms("MAXGIFT", "נטען עבורך גיפט קארד בסך 150 ₪. קוד מימוש: GC7H2K9"),
  foxSale: sms(
    "FOX",
    "FOX: סוף עונה! עד 50% הנחה על כל הקולקציה, רק עד 5/12. לרכישה: https://fox.co.il/sale להסרה השב הסר",
  ),
  kspMail: mail(
    '"KSP" <news@ksp.co.il>',
    "בלאק פריידי ב-KSP: אוזניות ומחשבים במחירים מטורפים",
    "המבצע הגדול של השנה!\nלפטופ גיימינג החל מ-₪3,990\nאוזניות ב-30% הנחה\nקוד קופון: BLACK26\nהמבצע בתוקף עד 02/12/2026 או עד גמר המלאי.\nלהסרה מרשימת התפוצה לחצו כאן. unsubscribe",
  ),
  pizza: sms("DOMINOS", "דומינו'ס: 1+1 על כל הפיצות היום בלבד! להזמנות dominos.co.il להסרה השב הסר"),
  voucherPromo: mail(
    '"BUYME" <news@buyme.co.il>',
    "מבצע חורף: 20% הנחה על שוברי מתנה",
    "רק השבוע - 20% הנחה על כל שוברי המתנה באתר. המבצע עד 06/12/2026.\nלהסרה מרשימת התפוצה לחצו כאן",
  ),
  flightPromo: mail(
    '"ISSTA" <deals@issta.co.il>',
    "טיסות לאירופה החל מ-99$",
    "חופשה בחורף? טיסות ללונדון, פריז ורומא במבצע מיוחד. מלונות ב-25% הנחה. להסרה מרשימת התפוצה לחצו כאן",
  ),
  electricity: mail(
    '"חברת החשמל" <bills@iec.co.il>',
    "חשבון החשמל שלך לתקופה 09-10/2026",
    'לקוח יקר,\nחשבון החשמל התקופתי שלך מוכן.\nסכום לתשלום: 412.60 ש"ח\nלתשלום עד 14/12/2026\nלצפייה בחשבונית היכנסו לאזור האישי.',
  ),
  receipt: mail(
    '"Wolt" <info@wolt.com>',
    "קבלה על ההזמנה שלך",
    'תודה על ההזמנה!\nחשבונית מס קבלה מספר 55123\nסה"כ: ₪86.00\nשולם בכרטיס אשראי.',
  ),
  cardCharge: sms("MAX", 'בכרטיסך המסתיים ב-4321 בוצעה עסקה בסופר פארם בסך 149.90 ש"ח בתאריך 30/11/26.'),
  salary: sms("LEUMI", 'לקוח יקר, לחשבונך הופקדה משכורת בסך 12,450.00 ש"ח. יתרת העו"ש מעודכנת באפליקציה.'),
  parcel: sms(
    "ISRAELPOST",
    "חבילתך RR123456789IL ממתינה לאיסוף בסניף דואר רמת אביב. מספר מעקב: RR123456789IL. ניתן לאסוף עד 10/12/2026.",
  ),
  courier: sms("0523334444", "שלום, שליח מחברת צ'יטה. המשלוח שלך יגיע מחר בין 10:00 ל-14:00."),
  delivered: sms("HFD", "המשלוח שלך נמסר. תודה שבחרת HFD."),
  clinic: sms(
    "Maccabi",
    'תזכורת: נקבע לך תור לד"ר כהן, רופא משפחה, ביום שלישי 08/12/2026 בשעה 10:30 במרפאת רמת אביב. לאישור הגעה השב 1.',
  ),
  garage: sms("0549998877", "היי, המוסך כאן. קבעת תור לטסט ב-3.12 בשעה 08:00. נתראה!"),
  concert: mail(
    '"Eventim" <tickets@eventim.co.il>',
    "הכרטיסים שלך להופעה של שלמה ארצי",
    "ההזמנה אושרה!\nשלמה ארצי - היכל התרבות תל אביב\nיום חמישי, 17 בדצמבר 2026, 21:00\nשורה 12, מושב 8\n2 כרטיסים, סה\"כ ₪598",
  ),
  flight: mail(
    '"EL AL" <noreply@elal.co.il>',
    "אישור הזמנה - טיסה LY315 ללונדון",
    "שלום,\nהטיסה שלך: LY315 תל אביב (TLV) - לונדון (LHR)\nתאריך: 22/01/2027 המראה 06:50\nצ'ק אין באתר נפתח 24 שעות לפני הטיסה.",
  ),
  otp: sms("PayBox", "קוד האימות שלך הוא 482913. אין להעביר את הקוד לאף אחד."),
  otpEnglish: sms("Google", "G-551823 is your Google verification code."),
  mom: sms("אמא", "מתי אתה מגיע לארוחת שישי? אבא מכין חמין"),
  friend: sms("0501234567", "אחי אתה בא היום לכדורגל?"),
  notice: mail('"GitHub" <noreply@github.com>', "[repo] New sign-in from Chrome on Mac", "We noticed a new sign-in to your account."),
} satisfies Record<string, RawMessage>;
