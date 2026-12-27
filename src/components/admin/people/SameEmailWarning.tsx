import { getTranslations } from "next-intl/server";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { SameEmail } from "@/lib/members/same-email";

/**
 * Members sharing an email, to check whether one was entered twice. Only a warning: a
 * family may share one. `currentId`: the profile being read, not linked to itself.
 */
export async function SameEmailWarning({
    shared,
    currentId,
}: {
    shared: SameEmail[];
    currentId?: string;
}) {
    if (shared.length === 0) return null;
    const t = await getTranslations("Members.sameEmail");
    return (
        <section
            aria-labelledby="same-email"
            className="bg-warning-bg text-warning-fg rounded-card flex gap-3 p-4 text-sm"
        >
            <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
            <div className="flex min-w-0 flex-col gap-2">
                <h2 id="same-email" className="font-sans font-semibold">
                    {t("title")}
                </h2>
                <ul className="flex flex-col gap-1">
                    {shared.map((s) => (
                        <li key={s.email} className="break-words">
                            <span className="break-all">{s.email}</span>:{" "}
                            {s.people.map((p, i) => (
                                <span key={p.id}>
                                    {i > 0 && ", "}
                                    {p.id === currentId ? (
                                        p.fullName
                                    ) : (
                                        <Link
                                            href={`/admin/people/${p.id}`}
                                            className="font-semibold underline underline-offset-4"
                                        >
                                            {p.fullName}
                                        </Link>
                                    )}
                                </span>
                            ))}
                        </li>
                    ))}
                </ul>
                <p>{t("hint")}</p>
            </div>
        </section>
    );
}
