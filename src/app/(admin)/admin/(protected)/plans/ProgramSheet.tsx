import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import type { ProgramSheetData } from "./sheet";
import { timeSlots } from "./slots";

/**
 * The running order columns from a tablet up, and always when printed (a portrait page is
 * narrower than a tablet): time, item, details, PIC, note.
 */
const COLUMNS =
    "gap-x-4 md:grid-cols-[7rem_minmax(0,1fr)_minmax(0,1.6fr)_8rem_minmax(0,0.7fr)] print:grid-cols-[6rem_minmax(0,1fr)_minmax(0,1.6fr)_7rem_minmax(0,0.7fr)]";
/** A time slot: its time once, then its programs (the rest of `COLUMNS`). */
const SLOT =
    "gap-x-4 md:grid md:grid-cols-[7rem_minmax(0,1fr)] print:grid print:grid-cols-[6rem_minmax(0,1fr)]";
const ROW_COLUMNS =
    "gap-x-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_8rem_minmax(0,0.7fr)] print:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_7rem_minmax(0,0.7fr)]";

/**
 * The program sheet: a clean page to read, print or share. Church name, program name, date
 * and time, address, goal, the running order (time, item and details, PIC, note) and who to
 * contact. Shown in the "View program" popup and on the print page.
 */
export async function ProgramSheet({
    sheet,
    headingLevel = "h2",
}: {
    sheet: ProgramSheetData;
    /** h1 on the print page, h2 inside the popup (its title is the dialog's h2). */
    headingLevel?: "h1" | "h2";
}) {
    const t = await getTranslations("Plans");
    const brand = await getTranslations("Brand");
    const Heading = headingLevel;
    const Sub = headingLevel === "h1" ? "h2" : "h3";

    const info: [string, string | null][] = [
        [t("sheet.when"), sheet.when],
        [t("sheet.pic"), sheet.pic],
        [t("sheet.address"), sheet.address],
        [t("sheet.goal"), sheet.goal],
    ];
    const contact = sheet.contact;
    /** A cell of the running order; on a phone it says what it is ("PIC: …"). */
    const cell = (
        field: "details" | "picId" | "note",
        value: string | null,
        strong = false,
    ) => (
        <p
            data-sheet-cell={field}
            className={cn(
                "break-words whitespace-pre-wrap",
                !value && "max-md:not-print:hidden",
            )}
        >
            <span className="text-ink-muted md:sr-only print:sr-only">
                {t(`frame.fields.${field}`)}:{" "}
            </span>
            <span className={cn(strong && "font-semibold")}>
                {value || "-"}
            </span>
        </p>
    );

    return (
        <article data-program-sheet className="flex flex-col gap-5">
            <header className="border-gold flex flex-col gap-1 border-b-4 pb-3">
                <p className="text-ink-muted text-xs font-semibold tracking-wide uppercase">
                    {brand("name")} · {t("sheet.name")}
                </p>
                <Heading
                    id="program-sheet-title"
                    className="font-heading text-heading text-2xl font-semibold break-words"
                >
                    {sheet.title}
                </Heading>
            </header>

            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                {info.map(([label, value]) => (
                    <div key={label} className="contents">
                        <dt className="text-ink-muted font-semibold">
                            {label}
                        </dt>
                        <dd className="break-words whitespace-pre-wrap">
                            {value || "-"}
                        </dd>
                    </div>
                ))}
            </dl>

            <section
                aria-labelledby="program-sheet-frame"
                className="flex flex-col gap-2"
            >
                <Sub
                    id="program-sheet-frame"
                    className="text-heading text-lg font-semibold"
                >
                    {t("sheet.frame")}
                </Sub>
                {sheet.frames.length === 0 && (
                    <p className="text-ink-muted text-sm">
                        {t("sheet.noItems")}
                    </p>
                )}
                {sheet.frames.map((frame) => (
                    <div key={frame.id} data-sheet-frame>
                        {sheet.frames.length > 1 && (
                            <p className="text-heading pt-2 pb-1 font-semibold break-words">
                                {frame.title}
                            </p>
                        )}
                        <ol className="border-line flex flex-col border-t">
                            <li
                                aria-hidden
                                className={cn(
                                    COLUMNS,
                                    "text-ink-muted border-line hidden border-b py-2 text-xs font-semibold tracking-wide uppercase md:grid print:grid",
                                )}
                            >
                                <span>{t("frame.fields.slot")}</span>
                                <span>{t("frame.fields.title")}</span>
                                <span>{t("frame.fields.details")}</span>
                                <span>{t("frame.fields.picId")}</span>
                                <span>{t("frame.fields.note")}</span>
                            </li>
                            {timeSlots(frame.items).map((rows) => (
                                <li
                                    key={rows[0].id}
                                    data-sheet-slot
                                    className={cn(
                                        SLOT,
                                        "border-line border-b py-3 text-sm",
                                    )}
                                >
                                    <span className="tabular text-heading font-semibold">
                                        {rows[0].time}
                                    </span>
                                    <ul className="divide-line divide-y">
                                        {rows.map((item) => (
                                            <li
                                                key={item.id}
                                                data-sheet-item
                                                className={cn(
                                                    ROW_COLUMNS,
                                                    "grid gap-y-1 py-2 first:pt-0 last:pb-0",
                                                )}
                                            >
                                                <span className="text-heading font-semibold break-words">
                                                    {item.title || "-"}
                                                </span>
                                                {cell("details", item.details)}
                                                {cell("picId", item.pic, true)}
                                                {cell("note", item.note)}
                                            </li>
                                        ))}
                                    </ul>
                                </li>
                            ))}
                        </ol>
                    </div>
                ))}
            </section>

            <section
                aria-labelledby="program-sheet-contact"
                className="bg-surface-muted rounded-card flex flex-col gap-1 p-4 text-sm"
            >
                <Sub
                    id="program-sheet-contact"
                    className="text-heading font-semibold"
                >
                    {t("sheet.contact")}
                </Sub>
                {contact ? (
                    <p data-sheet-contact className="break-words">
                        <span className="font-semibold">{contact.name}</span>
                        {contact.phone && (
                            <>
                                {" · "}
                                <a
                                    href={`tel:${contact.phone.replace(/\s/g, "")}`}
                                    className="underline underline-offset-2"
                                >
                                    {contact.phone}
                                </a>
                            </>
                        )}
                        {contact.email && (
                            <>
                                {" · "}
                                <a
                                    href={`mailto:${contact.email}`}
                                    className="underline underline-offset-2"
                                >
                                    {contact.email}
                                </a>
                            </>
                        )}
                    </p>
                ) : (
                    <p className="text-ink-muted">{t("sheet.noContact")}</p>
                )}
            </section>
        </article>
    );
}
