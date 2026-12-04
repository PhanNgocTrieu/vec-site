import { Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { TitleActions } from "./TitleActions";

// Admin pages render per request (see the admin layout).
export const instant = false;

const DONE = ["added", "saved"] as const;

/** Title list: add, rename, reorder, hide or show, delete when nobody holds it (titles.manage). */
export default async function TitlesPage({
    searchParams,
}: PageProps<"/admin/titles">) {
    await requirePermission("titles.manage");
    const t = await getTranslations("Titles");
    const locale = await getLocale();
    const { done } = await searchParams;

    const supabase = await createClient();
    const [titles, counts] = await Promise.all([
        supabase
            .from("titles")
            .select(
                "id, name_en, name_vi, abbreviation_vi, sort_order, is_hidden",
            )
            .order("sort_order")
            .order("name_en")
            .order("id"),
        supabase.rpc("title_holder_counts"),
    ]);
    if (titles.error) throw titles.error;
    if (counts.error) throw counts.error;
    const holders = new Map(counts.data.map((c) => [c.title_id, c.holders]));
    const list = titles.data;
    const doneMessage = DONE.find((d) => d === done);

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                        {t("title")}
                    </h1>
                    <p className="text-muted-foreground max-w-prose text-sm">
                        {t("intro")}
                    </p>
                </div>
                <Button asChild size="lg" className="h-10 px-4">
                    <Link href="/admin/titles/new">
                        <Plus aria-hidden />
                        {t("addButton")}
                    </Link>
                </Button>
            </div>

            {doneMessage && (
                <p
                    role="status"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {t(`done.${doneMessage}`)}
                </p>
            )}

            {list.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {t("empty")}
                </p>
            ) : (
                <ol className="flex flex-col divide-y rounded-lg border">
                    {list.map((ti, i) => {
                        const name = locale === "vi" ? ti.name_vi : ti.name_en;
                        const count = Number(holders.get(ti.id) ?? 0);
                        return (
                            <li
                                key={ti.id}
                                data-title={ti.id}
                                className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center"
                            >
                                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <p className="flex flex-wrap items-center gap-2 font-medium">
                                        <span data-title-name>{name}</span>
                                        {ti.is_hidden && (
                                            <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                                                {t("hidden")}
                                            </span>
                                        )}
                                    </p>
                                    <p className="text-muted-foreground text-sm">
                                        <span lang="en">{ti.name_en}</span>
                                        {" · "}
                                        <span lang="vi">{ti.name_vi}</span>
                                        {ti.abbreviation_vi && (
                                            <>
                                                {" · "}
                                                <span lang="vi">
                                                    {ti.abbreviation_vi}
                                                </span>
                                            </>
                                        )}
                                    </p>
                                    <p className="text-muted-foreground text-sm">
                                        {t("holders", { count })}
                                    </p>
                                </div>
                                <TitleActions
                                    id={ti.id}
                                    name={name}
                                    hidden={ti.is_hidden}
                                    held={count > 0}
                                    first={i === 0}
                                    last={i === list.length - 1}
                                />
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}
