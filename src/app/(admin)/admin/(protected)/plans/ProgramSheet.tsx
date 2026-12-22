import { getTranslations } from "next-intl/server";
import type { ProgramSheetData } from "./sheet";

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
                {sheet.items.length === 0 ? (
                    <p className="text-ink-muted text-sm">
                        {t("sheet.noItems")}
                    </p>
                ) : (
                    <ol className="border-line flex flex-col border-t">
                        <li
                            aria-hidden
                            className="text-ink-muted border-line hidden gap-x-4 border-b py-2 text-xs font-semibold tracking-wide uppercase sm:grid sm:grid-cols-[9rem_1fr_10rem]"
                        >
                            <span>{t("frame.fields.slot")}</span>
                            <span>{t("frame.fields.title")}</span>
                            <span>{t("frame.fields.picId")}</span>
                        </li>
                        {sheet.items.map((item) => (
                            <li
                                key={item.id}
                                data-sheet-item
                                className="border-line grid gap-x-4 gap-y-1 border-b py-3 text-sm sm:grid-cols-[9rem_1fr_10rem]"
                            >
                                <span className="tabular flex flex-col">
                                    {item.day && (
                                        <span className="text-ink-muted">
                                            {item.day}
                                        </span>
                                    )}
                                    <span className="text-heading font-semibold">
                                        {item.time}
                                    </span>
                                </span>
                                <div className="flex min-w-0 flex-col gap-1">
                                    <span className="text-heading font-semibold break-words">
                                        {item.title}
                                    </span>
                                    {item.details && (
                                        <p className="break-words whitespace-pre-wrap">
                                            {item.details}
                                        </p>
                                    )}
                                    {item.note && (
                                        <p className="text-ink-muted break-words whitespace-pre-wrap">
                                            {t("frame.fields.note")}:{" "}
                                            {item.note}
                                        </p>
                                    )}
                                </div>
                                <span data-sheet-pic className="break-words">
                                    <span className="text-ink-muted sm:sr-only">
                                        {t("frame.fields.picId")}:{" "}
                                    </span>
                                    <span className="font-semibold">
                                        {item.pic || "-"}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ol>
                )}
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
