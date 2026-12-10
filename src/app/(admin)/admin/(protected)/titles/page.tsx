import { Suspense } from "react";
import { Plus, Tags } from "lucide-react";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Tag } from "@/components/ui/status-badge";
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
export default async function TitlesPage() {
    await requirePermission("titles.manage");
    const t = await getTranslations("Titles");
    const locale = await getLocale();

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

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    <Button asChild>
                        <Link href="/admin/titles/new">
                            <Plus aria-hidden />
                            {t("addButton")}
                        </Link>
                    </Button>
                }
            />

            <Suspense>
                <DoneToast
                    messages={Object.fromEntries(
                        DONE.map((d) => [d, t(`done.${d}`)]),
                    )}
                />
            </Suspense>

            {list.length === 0 ? (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState icon={Tags} title={t("empty")} />
                </div>
            ) : (
                <ol className="border-line bg-surface shadow-card rounded-card divide-line flex flex-col divide-y border">
                    {list.map((ti, i) => {
                        const name = locale === "vi" ? ti.name_vi : ti.name_en;
                        const count = Number(holders.get(ti.id) ?? 0);
                        return (
                            <li
                                key={ti.id}
                                data-title={ti.id}
                                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center md:px-6"
                            >
                                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <p className="text-ink flex flex-wrap items-center gap-2 font-semibold">
                                        <span data-title-name>{name}</span>
                                        {ti.is_hidden && (
                                            <Tag>{t("hidden")}</Tag>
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
        </div>
    );
}
