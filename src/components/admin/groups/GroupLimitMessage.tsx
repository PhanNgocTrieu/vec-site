"use client";

import { useLocale, useTranslations } from "next-intl";
import { groupLimitNames, type GroupLimit } from "@/lib/members/group-limits";

/**
 * Why a member change was refused by the group limits (004 v1.6, plan D33), naming the
 * groups in the way in the reader's language. Used by the group page and My cell groups.
 */
export function GroupLimitMessage({ limit }: { limit: GroupLimit }) {
    const t = useTranslations("GroupLimits");
    const locale = useLocale();
    return t(limit.rule, { groups: groupLimitNames(limit.groups, locale) });
}
