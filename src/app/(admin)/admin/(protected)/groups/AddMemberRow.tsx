"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { NameCombobox } from "@/components/admin/NameCombobox";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { PersonChoice } from "@/lib/members/lookup";
import { nameMatches } from "@/lib/members/names";
import { cn } from "@/lib/utils";
import { GROUP_ROLES, type GroupRole } from "@/lib/validation/group";
import { setGroupRole, type GroupActionResult } from "./actions";

/**
 * The last row of the members list (owner, 2026-12-27): type a name, pick the person in
 * the drop list, choose the role, add. It stays ready for the next person. `compact` is for
 * the foot of a column in the list of groups: role and button only once someone is chosen.
 */
export function AddMemberRow({
    groupId,
    groupName,
    memberIds,
    people,
    compact = false,
}: {
    groupId: string;
    groupName: string;
    memberIds: string[];
    /** Everyone who can be added. */
    people: PersonChoice[];
    compact?: boolean;
}) {
    const t = useTranslations("Groups");
    const tm = useTranslations("Members");
    const tp = useTranslations("PersonPicker");
    const router = useRouter();
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState("");
    const [chosen, setChosen] = useState<PersonChoice | null>(null);
    const [role, setRole] = useState<GroupRole>("member");
    const [result, setResult] = useState<GroupActionResult | null>(null);
    const [added, setAdded] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const type = (value: string) => {
        setQuery(value);
        setChosen(null);
        setResult(null);
        setAdded(null);
    };

    const add = (e: React.FormEvent) => {
        e.preventDefault();
        if (!chosen || pending) return;
        startTransition(async () => {
            const res = await setGroupRole(groupId, chosen.id, role);
            setResult(res);
            if (!res.ok) return;
            setAdded(chosen.fullName);
            setChosen(null);
            setQuery("");
            setRole("member");
            input.current?.focus();
            router.refresh();
        });
    };

    const alreadyIn = chosen !== null && memberIds.includes(chosen.id);
    const noneFound =
        !chosen && !people.some((p) => nameMatches(p.fullName, query));

    return (
        <form
            aria-label={t("addMemberTo", { group: groupName })}
            onSubmit={add}
            className="flex w-full flex-col gap-2"
        >
            <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor={`${id}-person`} className="sr-only">
                    {tp("findPerson")}
                </Label>
                <NameCombobox
                    ref={input}
                    id={`${id}-person`}
                    strict
                    listLabel={tp("list")}
                    options={people.map((p) => ({
                        id: p.id,
                        name: p.fullName,
                        hint: memberIds.includes(p.id)
                            ? t("inGroup")
                            : undefined,
                    }))}
                    value={query}
                    onValueChange={type}
                    onPick={(o) => {
                        setQuery(o.name);
                        setChosen({ id: o.id, fullName: o.name });
                        setResult(null);
                        setAdded(null);
                    }}
                    placeholder={
                        compact
                            ? t("addMemberButton")
                            : t("addMemberPlaceholder")
                    }
                    wrapperClassName={cn(
                        "w-full",
                        !compact && "sm:w-auto sm:min-w-56 sm:flex-1",
                    )}
                />
                {(!compact || chosen) && (
                    <>
                        <Label htmlFor={`${id}-role`} className="sr-only">
                            {t("role")}
                        </Label>
                        <NativeSelect
                            id={`${id}-role`}
                            value={role}
                            onChange={(e) =>
                                setRole(e.target.value as GroupRole)
                            }
                        >
                            {GROUP_ROLES.map((r) => (
                                <option key={r} value={r}>
                                    {tm(`groupRoles.${r}`)}
                                </option>
                            ))}
                        </NativeSelect>
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                            disabled={!chosen}
                            aria-label={t("addToGroup")}
                            title={compact ? t("addToGroup") : undefined}
                        >
                            <UserPlus aria-hidden />
                            {!compact && t("addToGroup")}
                        </Button>
                    </>
                )}
            </div>
            <p role="status" className="text-ink-muted text-sm empty:hidden">
                {noneFound
                    ? tp("noneFound")
                    : alreadyIn
                      ? t("alreadyIn", { name: chosen.fullName })
                      : added && t("memberAdded", { name: added })}
            </p>
            {result && !result.ok && (
                <p role="alert" className="text-destructive text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </form>
    );
}
