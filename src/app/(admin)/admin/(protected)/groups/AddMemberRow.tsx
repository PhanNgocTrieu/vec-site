"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { PersonChoice } from "@/lib/members/lookup";
import { cn } from "@/lib/utils";
import { GROUP_ROLES, type GroupRole } from "@/lib/validation/group";
import { findPeople, setGroupRole, type GroupActionResult } from "./actions";

/** Waits for a pause in typing before asking the server. */
const SEARCH_DELAY_MS = 250;

/**
 * The last row of the members list (owner, 2026-12-27): type a name, pick the person among
 * the suggestions, choose the role, add. It stays ready for the next person. `compact` is for
 * the foot of a column in the list of groups: role and button only once someone is chosen.
 */
export function AddMemberRow({
    groupId,
    groupName,
    memberIds,
    compact = false,
}: {
    groupId: string;
    groupName: string;
    memberIds: string[];
    compact?: boolean;
}) {
    const t = useTranslations("Groups");
    const tm = useTranslations("Members");
    const tp = useTranslations("PersonPicker");
    const router = useRouter();
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    /** Counts the searches, so a slow answer never replaces a newer one. */
    const search = useRef(0);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<PersonChoice[] | null>(null);
    const [active, setActive] = useState(-1);
    const [chosen, setChosen] = useState<PersonChoice | null>(null);
    const [role, setRole] = useState<GroupRole>("member");
    const [result, setResult] = useState<GroupActionResult | null>(null);
    const [added, setAdded] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    useEffect(() => () => clearTimeout(timer.current), []);

    const close = () => {
        clearTimeout(timer.current);
        search.current++;
        setResults(null);
        setActive(-1);
    };
    const type = (value: string) => {
        setQuery(value);
        setChosen(null);
        setResult(null);
        setAdded(null);
        close();
        if (!value.trim()) return;
        const mine = search.current;
        timer.current = setTimeout(async () => {
            const found = await findPeople(value);
            if (mine === search.current) setResults(found);
        }, SEARCH_DELAY_MS);
    };
    const choose = (person: PersonChoice) => {
        close();
        setChosen(person);
        setQuery(person.fullName);
        input.current?.focus();
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        // Enter also ends a word in Vietnamese input methods.
        if (!results?.length || e.nativeEvent.isComposing) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            const from = active === -1 && step === -1 ? 0 : active;
            setActive((from + step + results.length) % results.length);
        } else if (e.key === "Escape") {
            e.preventDefault();
            close();
        } else if (e.key === "Enter") {
            e.preventDefault();
            const person =
                results[active] ?? (results.length === 1 ? results[0] : null);
            if (person) choose(person);
        }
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
    const open = results !== null && results.length > 0;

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
                <Input
                    ref={input}
                    id={`${id}-person`}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={open}
                    aria-controls={open ? `${id}-results` : undefined}
                    aria-activedescendant={
                        open && active >= 0 ? `${id}-${active}` : undefined
                    }
                    value={query}
                    onChange={(e) => type(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={
                        compact
                            ? t("addMemberButton")
                            : t("addMemberPlaceholder")
                    }
                    autoComplete="off"
                    className={cn(
                        "h-10 w-full",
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
            {open && (
                <ul
                    id={`${id}-results`}
                    role="listbox"
                    aria-label={tp("results")}
                    className="border-line bg-surface max-h-64 overflow-y-auto rounded-md border p-1 text-sm"
                >
                    {results.map((p, i) => (
                        <li
                            key={p.id}
                            id={`${id}-${i}`}
                            role="option"
                            aria-selected={i === active}
                            // Keeps the focus in the name field.
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => choose(p)}
                            className={cn(
                                "cursor-pointer rounded px-3 py-2",
                                i === active && "bg-surface-muted",
                            )}
                        >
                            {p.fullName}
                            {memberIds.includes(p.id) && (
                                <span className="text-ink-muted">
                                    {" "}
                                    {t("inGroup")}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <p role="status" className="text-ink-muted text-sm empty:hidden">
                {results?.length === 0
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
