import { localDate } from "../time";
import {
  CONFIDENT,
  type Category,
  type Classification,
  type ItemDraft,
  type ItemKind,
  type RawMessage,
  type Topic,
} from "../types";
import { amountAfterCue, findAmounts, findDiscount } from "./amounts";
import { dateAfterCue, findDates, firstOnOrAfter, type FoundDate } from "./dates";
import { firstUrl, isPhoneNumber, normalizeText, parseSender } from "./normalize";

/**
 * JavaScript's `\b` only knows Latin letters, so Hebrew words get their own
 * boundaries. A word may carry up to three one-letter prefixes (ו, ב, ל, ה...).
 */
const PRE = "(?<![א-ת])[ובלמהשכ]{0,3}";
const END = "(?![א-ת])";
const he = (body: string) => new RegExp(`${PRE}(?:${body})${END}`, "i");
const en = (body: string) => new RegExp(`\\b(?:${body})\\b`, "i");

interface Rule {
  cat: Category;
  w: number;
  re: RegExp;
}

const RULES: Rule[] = [
  // One-time codes
  { cat: "otp", w: 6, re: he("קוד (?:ה)?(?:אימות|כניסה|זיהוי|אבטחה|אישור|גישה)") },
  { cat: "otp", w: 6, re: he("קוד (?:ה)?חד[- ]?פעמי|סיסמ[הא] (?:ה)?(?:חד[- ]?פעמית|זמנית)|קוד זמני") },
  { cat: "otp", w: 6, re: en("verification code|one[- ]time (?:pass(?:word|code)?|code)|otp|security code|login code|your code is") },
  { cat: "otp", w: 3, re: he("אל תשתפ[וי]?|אין להעביר|לא למסור|הקוד שלך") },
  { cat: "otp", w: 3, re: en("do not share|don't share") },

  // Vouchers and gift cards the person owns
  { cat: "coupon", w: 4, re: he("שובר(?:ים|י|ך)?|גיפט ?קארד|כרטיס(?:י)? מתנה|תו(?:י)? (?:ה)?(?:קני[יה]ה|שי|זהב)") },
  { cat: "coupon", w: 4, re: en("gift ?card|e-?voucher|voucher|buy ?me") },
  { cat: "coupon", w: 3, re: he("רכשת|רכישתך|קנית|קיבלת (?:במתנה|מתנה|שובר)|שלח(?:ה)? לך (?:מתנה|שובר)|מתנה מ(?:את)?") },
  { cat: "coupon", w: 2, re: he("קוד (?:ה)?(?:שובר|מימוש)|מספר (?:ה)?שובר|למימוש|מימוש (?:ה)?(?:שובר|הטבה)|יתר(?:ה|ת) (?:ה)?(?:שובר|כרטיס|תו)|נטען|הוטען|טעון") },
  { cat: "coupon", w: 1, re: he("קופון|קופונים|בתוקף עד|תוקף|על סך|בשווי") },

  // Promotions
  { cat: "deal", w: 3, re: he("מבצע(?:ים|י)?|הנח(?:ה|ות|ת)|סייל") },
  { cat: "deal", w: 3, re: /(?<![\d.])\d{1,2}\s?%/ },
  { cat: "deal", w: 3, re: /(?<!\d)[1-4]\s?\+\s?[1-3](?!\d)/ },
  { cat: "deal", w: 3, re: en("sale|black ?friday|cyber ?monday|% ?off|discount|promo(?:tion)?|limited time|free shipping") },
  { cat: "deal", w: 3, re: he("בלאק ?פריידי|סייבר|עד גמר המלאי|מחיר(?:ים)? (?:מיוחד(?:ים)?|מטורף|מטורפים|מבצע|חסר תקדים)|חג הקניות") },
  { cat: "deal", w: 2, re: he("הטב(?:ה|ות|ת)|בלעדי(?:ת|ים)?|משלוח חינם|קולקצי(?:ה|ית)|חדש באתר|קוד קופון|קופון הנחה") },
  { cat: "deal", w: 2, re: he("לזמן מוגבל|רק היום|היום בלבד|מהרו|אחרון למבצע|החל מ|קנו עכשיו|לרכישה|לפרטים|להזמנות") },
  { cat: "deal", w: 2, re: en("shop now|new arrivals|deal(?:s)?|offer(?:s)?|unsubscribe") },

  // Bills, invoices, receipts
  { cat: "bill", w: 4, re: he("חשבונית|חשבון (?:ה)?(?:חשמל|מים|גז|ארנונה|טלפון|תקופתי|חודשי|דו[- ]חודשי)") },
  { cat: "bill", w: 4, re: he("לתשלום עד|מועד (?:ה)?(?:אחרון ל)?תשלום|יתר(?:ה|ת) לתשלום|סכום לתשלום|יתרת (?:ה)?חוב|לשלם עד") },
  { cat: "bill", w: 4, re: en("invoice|amount due|payment due|your bill") },
  { cat: "bill", w: 2, re: he("קבלה|הוראת קבע|ארנונה|אגר(?:ה|ת)|דו\"ח|קנס|חוב|התקבל תשלום|אישור תשלום") },
  { cat: "bill", w: 2, re: en("receipt|payment (?:received|confirmation)") },

  // Card charges and bank notices
  { cat: "money", w: 5, re: he("כרטיס(?:ך)? (?:ה)?(?:מסתיים|שמספרו|אשראי)|(?:בוצעה|אושרה|נדחתה) (?:ה)?(?:עסקה|רכישה)") },
  { cat: "money", w: 5, re: he("עסקה ב(?:כרטיס|סך)|חיוב ב(?:כרטיס|סך)|משיכת מזומן|חויב(?:ת|ה)?") },
  { cat: "money", w: 4, re: he("הופקד(?:ה|ו)?|העבר(?:ה|ת) (?:כספים|בנקאית)|זיכוי(?:ים)?|יתרת (?:ה)?(?:חשבון|עו\"ש)|משכורת|קיבלת (?:העברה|תשלום)") },
  { cat: "money", w: 3, re: en("transaction|card ending|was charged|purchase of") },

  // Deliveries
  { cat: "delivery", w: 4, re: he("חביל(?:ה|ת|תך|ות)|שליח(?:ים)?|מספר (?:ה)?מעקב|נקודת (?:ה)?(?:איסוף|חלוקה|מסירה)") },
  { cat: "delivery", w: 4, re: he("ממתינ(?:ה)? (?:לך )?(?:לאיסוף|בסניף)|נמסר(?:ה)?|בדרך אלי(?:ך|יך)|יצא(?:ה)? (?:לדרך|להפצה)") },
  { cat: "delivery", w: 4, re: he("הזמנ(?:ה|תך) (?:שלך )?(?:נשלחה|יצאה|בדרך|נארזה|מוכנה לאיסוף)|משלוח(?:ך)? (?:שלך|מספר|בדרך|יגיע|צפוי)") },
  { cat: "delivery", w: 4, re: en("tracking(?: number)?|out for delivery|shipped|your (?:package|parcel|order is on)|delivered") },
  { cat: "delivery", w: 2, re: he("משלוח(?:ים)?|איסוף|דואר ישראל|צ'יטה|בלדר") },
  { cat: "delivery", w: 2, re: en("ups|dhl|fedex|hfd|cheetah|aliexpress") },

  // Appointments
  { cat: "appointment", w: 5, re: he("(?:נקבע|זומן|תואם|נרשם) (?:לך )?(?:תור|פגישה|ביקור|טיפול)|(?:זומנת|קבעת) (?:ל)?(?:תור|פגישה)") },
  { cat: "appointment", w: 5, re: he("תזכורת (?:ל)?(?:תור|פגישה|ביקור|טיפול|בדיקה)|תור(?:ך)? (?:ל|אצל|ב)|לאישור (?:ה)?הגעה|אשר(?:י|ו)? הגעה") },
  { cat: "appointment", w: 3, re: he("פגיש(?:ה|ת|תך)|זימון|ביקור טכנאי|טכנאי") },
  { cat: "appointment", w: 3, re: en("appointment|your booking with|meeting (?:reminder|invitation)") },
  { cat: "appointment", w: 2, re: he("תור(?:ך|ים)?|תזכורת|מרפא(?:ה|ת)|רופא(?:ה|ת)?|ד\"ר|מוסך|טסט|מספרה|וטרינר") },

  // Events and tickets
  { cat: "event", w: 5, re: he("כרטיס(?:ים|י)? (?:ל(?:הופעה|הצגה|סרט|מופע|אירוע)|כניסה)|הכרטיסים שלך") },
  { cat: "event", w: 4, re: he("הופע(?:ה|ת)|הצג(?:ה|ת)|מופע|הנך מוזמן|הנך מוזמנת|הנכם מוזמנים|חתונ(?:ה|ת)|בר מצוו?ה|בת מצוו?ה") },
  { cat: "event", w: 4, re: /שורה \d+,? (?:מושב|כיסא) \d+/ },
  { cat: "event", w: 4, re: en("eventim|tickchak|your tickets?|e-?ticket") },
  { cat: "event", w: 2, re: he("אירוע|כנס|סדנ(?:ה|ת)|הרצא(?:ה|ת)|מפגש|וובינר|סרט|קולנוע") },
  { cat: "event", w: 2, re: en("webinar|event") },

  // Travel
  { cat: "travel", w: 5, re: he("טיס(?:ה|ת|תך|ות)|כרטיס עלייה למטוס|צ'ק[- ]?אין|נתב\"ג|טרמינל") },
  { cat: "travel", w: 5, re: en("flight|boarding pass|check[- ]?in|itinerary|booking\\.com|airbnb") },
  { cat: "travel", w: 4, re: he("הזמנת (?:ה)?(?:מלון|חדר|צימר|רכב)|אישור הזמנה ל(?:מלון|טיסה)") },
  { cat: "travel", w: 2, re: he("מלון|נופש|חופש(?:ה|ת)|דרכון|השכרת רכב|רכבת|אל על|ישראייר|ארקיע") },
  { cat: "travel", w: 2, re: en("hotel|reservation|el ?al|wizz|ryanair|easyjet") },
];

const SENDER_HINTS: { cat: Category; w: number; re: RegExp }[] = [
  { cat: "money", w: 3, re: /isracard|ישראכרט|\bmax\b|מקס|\bcal\b|כאל|leumi|לאומי|poalim|פועלים|discount|דיסקונט|mizrahi|מזרחי|\bbit\b|paybox|פייבוקס|pepper|fibi|הבינלאומי|amex/i },
  { cat: "delivery", w: 3, re: /israel ?post|דואר|cheetah|צ'יטה|\bhfd\b|\bups\b|\bdhl\b|fedex|boxit|בוקסיט|\bydm\b|aliexpress/i },
  { cat: "coupon", w: 3, re: /buy ?me|ביי ?מי|groupon|גרופון|baligam|בליגם|nofshonit|נופשונית|htzone|max ?gift|love ?gift|dream ?card|תו הזהב|cibus|סיבוס|10bis|תן ביס/i },
  { cat: "appointment", w: 2, re: /clalit|כללית|maccabi|מכבי|meuhedet|מאוחדת|leumit|לאומית שירותי/i },
  { cat: "travel", w: 2, re: /el ?al|אל על|israir|ישראייר|arkia|ארקיע|wizz|ryanair|easyjet|booking|airbnb|issta|איסתא/i },
  { cat: "event", w: 2, re: /eventim|tickchak|leaan|zappa|זאפה|cinema|סינמה|yes ?planet/i },
  { cat: "bill", w: 2, re: /\biec\b|חברת החשמל|bezeq|בזק|mei |מי אביבים|הגיחון|ארנונה|עיריית|municipal/i },
];

const TOPIC_WORDS: Record<Exclude<Topic, "other">, RegExp> = {
  fashion: /אופנה|ביגוד|בגדים|נעל(?:יים|י)|שמל(?:ה|ות)|ג'ינס|קולקצי|חולצ|מעיל|הלבשה|תכשיט|\bfox\b|פוקס|castro|קסטרו|zara|זארה|h&m|renuar|רנואר|\bgolf\b|גולף|terminal ?x|טרמינל|american eagle|asos|shein|שיין|adika|עדיקה|nike|adidas|pandora|פנדורה|delta|דלתא|intima|אינטימה/gi,
  food: /מסעד|פיצ(?:ה|ות)|בורגר|סושי|ארוח(?:ה|ות|ת)|wolt|וולט|תן ביס|10bis|סיבוס|מקדונלד|דומינו|קפה|cafe|ארומה|גלידה|שף|טעימ|אוכל|המבורגר/gi,
  grocery: /סופרמרקט|שופרסל|רמי לוי|ויקטורי|יוחננוף|טיב טעם|מחסני השוק|אושר עד|קרפור|carrefour|מצרכים|סל (?:ה)?קניות|יינות ביתן/gi,
  electronics: /אלקטרוניקה|סמארטפון|מחשב|לפטופ|טלוויזי|אוזניות|\bksp\b|\bbug\b|ivory|אייבורי|מחסני חשמל|iphone|אייפון|samsung|סמסונג|galaxy|טאבלט|גיימינג|playstation|xbox|מקרר|מכונת כביסה|\bzap\b|מוצרי חשמל/gi,
  home: /ריהוט|רהיט|ספ(?:ה|ות)|מיט(?:ה|ות)|מזרן|מזרנים|עיצוב (?:ה)?בית|איקאה|ikea|הום סנטר|home center|\bace\b|כלי בית|טקסטיל|מצעים|גינה|שיפוצ|fox home|כיתן|ורדינון|נעמן|סולתם/gi,
  travel: /טיס(?:ה|ות)|חופש(?:ה|ות)|נופש|מלון|מלונות|צימר|חו"ל|אילת|issta|איסתא|booking|אל על|ישראייר|ארקיע|קרוז|השכרת רכב|סופ"ש|יעדים/gi,
  beauty: /טיפוח|קוסמטיק|איפור|בושם|בשמים|שיער|סופר[- ]?פארם|super[- ]?pharm|גוד פארם|sephora|ספורה|ללין|laline|סבון|קרם|ספא|עיסוי|מניקור|לייזר/gi,
  kids: /ילדים|תינוק|צעצוע|לגו|lego|toys|שילב|shilav|בייבי|baby|עגל(?:ה|ות)|חיתול|כפר השעשועים/gi,
  sport: /ספורט|חדר כושר|כושר|אימון|אימונים|ריצה|אופני|דקטלון|decathlon|מגה ספורט|הולמס|holmes|יוגה|פילאטיס/gi,
  finance: /הלווא(?:ה|ות)|ביטוח|משכנתא|פנסי|השקע|ריבית|חיסכון|פיקדון|כרטיס אשראי חדש/gi,
  telecom: /חבילת גלישה|סלולר|סים|אינטרנט|סיבים|ג'יגה|\d+ ?gb\b|פרטנר|partner|סלקום|cellcom|פלאפון|pelephone|\bhot\b|הוט מובייל|בזק|bezeq|גולן טלקום|סטינג/gi,
  leisure: /הופע(?:ה|ות)|סרט(?:ים)?|קולנוע|תיאטרון|הצג(?:ה|ות)|מוזיאון|פארק|אטרקצי|בילוי|פסטיבל|סטנדאפ|חדר בריחה|באולינג/gi,
  auto: /רכב(?:ים)?|מוסך|צמיג|ליסינג|דלק|\bpaz\b|סונול|דור אלון|שטיפת רכב/gi,
};

const MARKETING_SMS = /(?<![א-ת])(?:להסרה|להסרת|הסר(?:ה)?(?: מרשימת| השב| שלח| הקלק| לחץ)?)(?![א-ת])/;
const MARKETING_MAIL = /unsubscribe|הסרה מרשימת|להסרה מרשימת|להסרה מקבלת|אינך מעוניין לקבל/i;

const CUES = {
  expiry: /(?<![א-ת])(?:[ובלמהשכ]{0,2}תוקף(?: (?:ה)?(?:שובר|קופון|הטבה|מבצע))?(?: עד)?|מימוש עד|ו?עד(?![א-ת])(?: ל?תאריך| ה(?![א-ת])| ל(?![א-ת])| יום [א-ת']+,?)?|\bvalid (?:until|thru|through)|\buntil\b|\bexpir\w*|\bends?\b(?: on)?)[\s:\-]*/i,
  due: /(?<![א-ת])(?:לתשלום עד|לשלם עד|מועד (?:ה)?(?:אחרון ל)?(?:ה)?תשלום|עד (?:ל)?תאריך|עד ה(?![א-ת])|ייגבה ב|יחויב ב|תאריך (?:ה)?חיוב|\bdue\b(?: date| by| on)?)[\s:\-]*/i,
  when: /(?<![א-ת])(?:בתאריך|לתאריך|ביום|ליום|מועד(?: ה[א-ת]+)?|תאריך|\bon\b)[\s:\-]*/i,
  arrival: /(?<![א-ת])(?:יגיע|תגיע|יימסר|תימסר|צפוי(?:ה)?(?: להגיע)?|אספקה|מסירה|תסופק|\bestimated\b|\barriving\b|\bby\b)[\s:\-]*(?:עד |ב-?|ביום [א-ת']+,? )?/i,
  couponValue: /(?<![א-ת])(?:על סך|בסך|בשווי|שווי|ע"ס|בסכום|יתר[הת](?: (?:ה)?[א-ת]+)?|סכום (?:ה)?(?:שובר|טעינה|מתנה)|טעון ב|נטען ב|\bworth\b|\bvalue\b(?: of)?)[\s:\-]*(?:של\s*)?/i,
  billAmount: /(?<![א-ת])(?:לתשלום|סך הכל|סה"כ|סכום(?: (?:ה)?חשבון| לתשלום)?|על סך|בסך|יתר[הת](?: לתשלום)?|חוב(?: בסך)?|\btotal\b|\bamount due\b)[\s:\-]*(?:של\s*)?/i,
  chargeAmount: /(?<![א-ת])(?:בסך|על סך|בסכום|סכום|חיוב של)[\s:\-]*(?:של\s*)?/i,
};

const PAID = /(?<![א-ת])(?:קבלה|שולם|התקבל תשלום|תשלומך התקבל|אישור תשלום|חשבונית מס[/ ]קבלה)(?![א-ת])|receipt|payment received/i;
const DELIVERED = /(?<![א-ת])(?:נמסר(?:ה)?|נאסף(?:ה)?)(?![א-ת])|\bdelivered\b/i;

const KIND_OF: Partial<Record<Category, ItemKind>> = {
  coupon: "coupon",
  deal: "deal",
  bill: "bill",
  money: "charge",
  delivery: "delivery",
  appointment: "appointment",
  event: "event",
  travel: "travel",
};

interface Prepared {
  raw: RawMessage;
  text: string;
  ref: string;
  senderName: string;
  marketing: boolean;
}

function prepare(raw: RawMessage): Prepared {
  const sender = parseSender(raw.sender);
  const text = normalizeText([raw.subject, raw.body].filter(Boolean).join("\n")).slice(0, 6000);
  const marketing = raw.source === "gmail" ? MARKETING_MAIL.test(text) : MARKETING_SMS.test(text) || MARKETING_MAIL.test(text);
  return { raw, text, ref: localDate(raw.receivedAt), senderName: sender.name, marketing };
}

function score(p: Prepared): Partial<Record<Category, number>> {
  const scores: Partial<Record<Category, number>> = {};
  for (const rule of RULES) {
    if (rule.re.test(p.text)) scores[rule.cat] = (scores[rule.cat] ?? 0) + rule.w;
  }
  for (const hint of SENDER_HINTS) {
    if (hint.re.test(p.raw.sender)) scores[hint.cat] = (scores[hint.cat] ?? 0) + hint.w;
  }
  if (p.marketing) scores.deal = (scores.deal ?? 0) + (p.raw.source === "gmail" ? 2 : 4);
  return scores;
}

export function detectTopic(text: string): Topic {
  let best: Topic = "other";
  let bestHits = 0;
  for (const [topic, re] of Object.entries(TOPIC_WORDS) as [Exclude<Topic, "other">, RegExp][]) {
    const hits = text.match(re)?.length ?? 0;
    if (hits > bestHits) {
      best = topic;
      bestHits = hits;
    }
  }
  return best;
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + "…";
}

const GREETING = /^(?:היי|הי|שלום|אהלן|לקוח(?:ה)? יקר(?:ה)?|לקוחות יקרים|hi|hello|dear)(?![א-תa-z])/i;

/** A message with no subject is titled by its most informative sentence, not its greeting. */
function titleOf(p: Prepared): string {
  if (p.raw.subject?.trim()) return clip(normalizeText(p.raw.subject), 90);
  const withoutLinks = p.text.replace(/https?:\/\/\S+/gi, " ");
  const sentences = withoutLinks
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);
  let best = sentences[0] ?? withoutLinks;
  let bestScore = -Infinity;
  for (const sentence of sentences) {
    const value = (/\d/.test(sentence) ? 2 : 0) + (sentence.length >= 20 ? 1 : 0) - (GREETING.test(sentence) ? 2 : 0);
    if (value > bestScore) {
      best = sentence;
      bestScore = value;
    }
  }
  return clip(best.replace(/[.!]+$/, ""), 90) || "הודעה";
}

function merchantOf(p: Prepared): string | null {
  const name = p.senderName.trim();
  if (!name || isPhoneNumber(name) || name.length > 40) return null;
  return name;
}

function findCode(text: string): string | null {
  const re = /(?:קוד(?: (?:ה)?(?:שובר|קופון|מימוש|הטבה|הנחה))?|מספר (?:ה)?שובר|(?:coupon |promo |voucher )?code)\s*(?:הוא|שלך|is)?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\-]{3,23})/gi;
  for (const m of text.matchAll(re)) {
    const token = m[1].replace(/-+$/, "");
    if (/\d/.test(token) || /^[A-Z]{4,}$/.test(token)) return token;
  }
  return null;
}

function findTracking(text: string): string | null {
  const re = /(?:מספר (?:ה)?(?:מעקב|משלוח|חבילה)|מס' (?:משלוח|מעקב)|משלוח מספר|חבילה מספר|tracking(?: number| no\.?| id)?)\s*[:#\-]?\s*([A-Za-z0-9]{6,24})/gi;
  for (const m of text.matchAll(re)) {
    if (/\d/.test(m[1])) return m[1].toUpperCase();
  }
  return null;
}

function chargeMerchant(text: string): string | null {
  const m =
    text.match(/(?:בבית (?:ה)?עסק|אצל)\s+([^\n,.:]{2,40}?)(?=\s+(?:בסך|על סך|בסכום|בתאריך)|[,.\n]|$)/) ??
    text.match(/(?:עסקה|רכישה|חיוב)\s+ב-?\s*([^\n,.:\d][^\n,.:]{1,38}?)\s+(?:בסך|על סך|בסכום)/) ??
    text.match(/\bat\s+([A-Za-z0-9 &'.-]{2,40}?)\s+(?:for|of)\b/);
  if (!m) return null;
  const name = m[1].trim();
  if (/^(?:כרטיס|סך)/.test(name)) return null;
  return name;
}

/** Prefer a date that also states a time, since that is the actual meeting slot. */
function slotOf(dates: FoundDate[], ref: string): FoundDate | null {
  const upcoming = dates.filter((d) => d.date >= ref);
  return upcoming.find((d) => d.time) ?? upcoming[0] ?? dates[dates.length - 1] ?? null;
}

/** Build the structured item for a message that belongs to `category`. */
export function extractItem(raw: RawMessage, category: Category): ItemDraft | null {
  const kind = KIND_OF[category];
  if (!kind) return null;
  const p = prepare(raw);
  const dates = findDates(p.text, p.ref);
  const amounts = findAmounts(p.text);

  const item: ItemDraft = {
    kind,
    title: titleOf(p),
    merchant: merchantOf(p),
    amount: null,
    code: null,
    date: null,
    time: null,
    topic: null,
    discount: null,
    url: firstUrl(p.raw.body),
    status: "active",
  };

  switch (kind) {
    case "coupon": {
      item.amount = (amountAfterCue(p.text, amounts, CUES.couponValue) ?? amounts[0])?.value ?? null;
      const expiry =
        dateAfterCue(p.text, dates, CUES.expiry) ?? [...dates].reverse().find((d) => d.date > p.ref) ?? null;
      item.date = expiry?.date ?? null;
      item.code = findCode(p.text);
      item.topic = detectTopic(`${p.senderName} ${p.text}`);
      break;
    }
    case "deal": {
      const expiry = dateAfterCue(p.text, dates, CUES.expiry) ?? [...dates].reverse().find((d) => d.date >= p.ref) ?? null;
      item.date = expiry?.date ?? null;
      item.discount = findDiscount(p.text);
      item.code = findCode(p.text);
      item.topic = detectTopic(`${p.senderName} ${p.text}`);
      break;
    }
    case "bill": {
      item.amount = (amountAfterCue(p.text, amounts, CUES.billAmount) ?? amounts[0])?.value ?? null;
      const due = dateAfterCue(p.text, dates, CUES.due) ?? dates.find((d) => d.date > p.ref) ?? null;
      item.date = due?.date ?? null;
      if (!due && PAID.test(p.text)) item.status = "used";
      break;
    }
    case "charge": {
      item.amount = (amountAfterCue(p.text, amounts, CUES.chargeAmount) ?? amounts[0])?.value ?? null;
      item.merchant = chargeMerchant(p.text) ?? item.merchant;
      item.date = p.ref;
      break;
    }
    case "delivery": {
      item.code = findTracking(p.text);
      const arrival = dateAfterCue(p.text, dates, CUES.arrival) ?? firstOnOrAfter(dates, p.ref);
      item.date = arrival?.date ?? null;
      item.time = arrival?.time ?? null;
      if (DELIVERED.test(p.text)) item.status = "used";
      break;
    }
    case "appointment":
    case "event":
    case "travel": {
      const slot = dateAfterCue(p.text, dates, CUES.when) ?? slotOf(dates, p.ref);
      const best = slot && !slot.time ? (slotOf(dates, p.ref) ?? slot) : slot;
      item.date = best?.date ?? null;
      item.time = best?.time ?? null;
      if (kind !== "appointment") {
        item.amount = amounts[0]?.value ?? null;
        item.code = findCode(p.text);
      }
      break;
    }
  }
  return item;
}

/** How much of the item's substance the rules actually managed to pull out. */
function hasSubstance(item: ItemDraft | null): boolean {
  if (!item) return true;
  switch (item.kind) {
    case "coupon":
      return item.amount !== null || item.code !== null || item.date !== null;
    case "bill":
    case "charge":
      return item.amount !== null;
    case "appointment":
    case "event":
    case "travel":
      return item.date !== null;
    default:
      return true;
  }
}

/** Classify with keyword rules only. Fast, free and private, but literal-minded. */
export function classifyByRules(raw: RawMessage): Classification {
  const p = prepare(raw);
  const scores = score(p);

  const hasShortCode = /(?<!\d|\d[.,/-])\d{4,8}(?!\d|[.,/-]\d)/.test(p.text);
  if ((scores.otp ?? 0) >= 6 && hasShortCode && p.text.length < 500) {
    return { category: "otp", confidence: 0.97, classifiedBy: "rules", item: null };
  }
  delete scores.otp;

  // A promotion that merely mentions vouchers is still a promotion.
  if (p.marketing && (scores.deal ?? 0) >= 6 && (scores.coupon ?? 0) < 9) {
    scores.coupon = Math.min(scores.coupon ?? 0, 2);
  }
  // Marketing mail about flights, shows or deliveries is a deal with that topic.
  if (p.marketing && (scores.deal ?? 0) >= 5) {
    for (const cat of ["travel", "event", "delivery", "appointment"] as const) {
      const current = scores[cat];
      if (current) scores[cat] = Math.min(current, 3);
    }
  }

  const ranked = (Object.entries(scores) as [Category, number][]).sort((a, b) => b[1] - a[1]);
  const [top, second] = ranked;

  if (!top || top[1] < 2) {
    const personal = raw.source !== "gmail" && (isPhoneNumber(p.senderName) || /^[א-ת' ]{2,25}$/.test(p.senderName));
    return {
      category: personal ? "personal" : "other",
      confidence: personal ? 0.5 : 0.3,
      classifiedBy: "rules",
      item: null,
    };
  }

  const category = top[0];
  const margin = top[1] - (second?.[1] ?? 0);
  let confidence = Math.min(0.97, 0.3 + 0.07 * top[1] + 0.1 * margin);
  const item = extractItem(raw, category);
  if (!hasSubstance(item)) confidence = Math.min(confidence, CONFIDENT - 0.05);

  return { category, confidence: Math.round(confidence * 100) / 100, classifiedBy: "rules", item };
}
