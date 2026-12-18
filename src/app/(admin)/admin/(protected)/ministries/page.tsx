import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HandHeart, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requirePermission } from "@/lib/auth/permissions";
import { contentFileSrc } from "@/lib/content/files";
import { publishState } from "@/lib/content/publish";
import { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/validation/content";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Ministries");
    return { title: t("title") };
}

/**
 * Operation → Ministries (spec 3.3, decision 22): the church's ministries for the public
 * site, in their order, each with its department and publish state.
 */
export default async function MinistriesPage() {
    const user = await requirePermission("admin.access");
    const canManage = can(user, "content.manage");
    const t = await getTranslations("Ministries");
    const tc = await getTranslations("Content");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("ministries")
        .select(
            "id, name_en, name_vi, description_en, description_vi, image_path, publish_at, groups(name_en, name_vi)",
        )
        .order("sort_order")
        .order("name_en");
    if (error) throw error;
    const now = new Date();

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast
                    messages={{ added: tc("added"), deleted: tc("deleted") }}
                />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    canManage && (
                        <Button asChild>
                            <Link href="/admin/ministries/new">
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            {data.length === 0 ? (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState
                        icon={HandHeart}
                        title={t("empty")}
                        body={canManage ? t("emptyBody") : undefined}
                    />
                </div>
            ) : (
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {data.map((m) => {
                        const state = publishState(m.publish_at, now);
                        return (
                            <li
                                key={m.id}
                                data-ministry
                                className="border-line bg-surface shadow-card rounded-card flex min-w-0 flex-col gap-3 overflow-hidden border"
                            >
                                {m.image_path && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={contentFileSrc(m.image_path)}
                                        alt=""
                                        className="h-36 w-full object-cover"
                                    />
                                )}
                                <div className="flex flex-col gap-2 p-4 pt-0 first:pt-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <Link
                                            href={`/admin/ministries/${m.id}`}
                                            className="text-heading font-semibold break-words underline-offset-4 hover:underline"
                                        >
                                            {localized(
                                                m.name_en,
                                                m.name_vi,
                                                locale,
                                            )}
                                        </Link>
                                        <StatusBadge
                                            domain="publish"
                                            status={state}
                                            label={tc(`states.${state}`)}
                                        />
                                    </div>
                                    {m.groups && (
                                        <p className="text-ink-muted text-sm">
                                            {t("runBy", {
                                                name: localized(
                                                    m.groups.name_en,
                                                    m.groups.name_vi,
                                                    locale,
                                                ),
                                            })}
                                        </p>
                                    )}
                                    <p className="text-ink line-clamp-3 text-sm">
                                        {localized(
                                            m.description_en,
                                            m.description_vi,
                                            locale,
                                        )}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
