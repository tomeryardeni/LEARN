import { Archive, ArchiveRestore, ChevronDown, Trash2 } from "lucide-react";
import { archiveAction, deleteMessageAction, recategorizeAction } from "@/app/actions";
import { parseSender } from "@/lib/classify/normalize";
import { CATEGORY_LABEL, CATEGORY_SHORT, FILING_CATEGORIES, SOURCE_LABEL } from "@/lib/labels";
import { formatStamp } from "@/lib/time";
import { CONFIDENT, type Message } from "@/lib/types";
import { CategoryIcon } from "./CategoryIcon";
import { Chip } from "./ui";

export function MessageCard({ message, today }: { message: Message; today: string }) {
  const sender = parseSender(message.sender).name;
  const preview = message.subject ?? message.body;
  const unsure = message.classifiedBy === "rules" && message.confidence < CONFIDENT;

  return (
    <details className="group rounded-2xl border border-line bg-surface">
      <summary className="flex items-start gap-3 p-3.5">
        <CategoryIcon category={message.category} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate font-semibold">{sender}</h3>
            <time dateTime={message.receivedAt} className="shrink-0 text-xs text-muted">
              {formatStamp(message.receivedAt, today)}
            </time>
          </div>
          <p className="mt-0.5 line-clamp-2 text-sm text-ink-2 group-open:hidden">{preview}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Chip tone={message.category}>{CATEGORY_SHORT[message.category]}</Chip>
            <Chip>{SOURCE_LABEL[message.source]}</Chip>
            {unsure ? <Chip tone="warn">סיווג לא ודאי</Chip> : null}
            {message.classifiedBy === "ai" ? <Chip>סווג ב-AI</Chip> : null}
          </div>
        </div>
        <ChevronDown
          className="mt-1 size-4 shrink-0 text-muted transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>

      <div className="border-t border-line p-3.5">
        {message.subject ? <p className="mb-2 font-medium">{message.subject}</p> : null}
        <p dir="auto" className="max-h-72 overflow-y-auto text-sm leading-relaxed break-words whitespace-pre-wrap text-ink-2">
          {message.body}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <form action={recategorizeAction} className="flex items-center gap-2">
            <input type="hidden" name="id" value={message.id} />
            <label className="sr-only" htmlFor={`category-${message.id}`}>
              סיווג ההודעה
            </label>
            <select
              id={`category-${message.id}`}
              name="category"
              defaultValue={message.category}
              className="h-9 rounded-lg border border-line bg-bg px-2 text-sm"
            >
              {FILING_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABEL[category]}
                </option>
              ))}
            </select>
            <button type="submit" className="h-9 rounded-lg bg-accent px-3 text-sm font-medium text-accent-ink">
              שינוי סיווג
            </button>
          </form>

          <div className="ms-auto flex items-center gap-1">
            <form action={archiveAction}>
              <input type="hidden" name="id" value={message.id} />
              <input type="hidden" name="archived" value={message.isArchived ? "false" : "true"} />
              <button
                type="submit"
                title={message.isArchived ? "החזרה מהארכיון" : "העברה לארכיון"}
                aria-label={message.isArchived ? "החזרה מהארכיון" : "העברה לארכיון"}
                className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                {message.isArchived ? (
                  <ArchiveRestore className="size-[18px]" aria-hidden />
                ) : (
                  <Archive className="size-[18px]" aria-hidden />
                )}
              </button>
            </form>
            <form action={deleteMessageAction}>
              <input type="hidden" name="id" value={message.id} />
              <button
                type="submit"
                title="מחיקה לצמיתות"
                aria-label="מחיקת ההודעה לצמיתות"
                className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="size-[18px]" aria-hidden />
              </button>
            </form>
          </div>
        </div>
      </div>
    </details>
  );
}
