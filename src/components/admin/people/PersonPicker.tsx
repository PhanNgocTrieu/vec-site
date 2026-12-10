"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PersonChoice } from "@/lib/members/lookup";

/**
 * Find a person by name and choose one (adding to a household or a group). `children`
 * renders what comes after the choice (relation or role, the add button); call `done`
 * once added to start over.
 */
export function PersonPicker({
    heading,
    find,
    children,
}: {
    heading: string;
    find: (query: string) => Promise<PersonChoice[]>;
    children: (chosen: PersonChoice, done: () => void) => React.ReactNode;
}) {
    const t = useTranslations("PersonPicker");
    const id = useId();
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<PersonChoice[] | null>(null);
    const [chosen, setChosen] = useState<PersonChoice | null>(null);
    const [pending, startTransition] = useTransition();

    const search = (e: React.FormEvent) => {
        e.preventDefault();
        setChosen(null);
        startTransition(async () => setResults(await find(query)));
    };
    const done = () => {
        setChosen(null);
        setResults(null);
        setQuery("");
    };

    return (
        <section
            aria-labelledby={`${id}-heading`}
            className="border-line bg-surface-muted flex flex-col gap-3 rounded-md border p-3"
        >
            <h3 id={`${id}-heading`} className="font-semibold">
                {heading}
            </h3>
            <form
                onSubmit={search}
                role="search"
                className="flex flex-wrap items-end gap-2"
            >
                <div className="flex flex-1 flex-col gap-1.5">
                    <Label htmlFor={`${id}-query`}>{t("findPerson")}</Label>
                    <Input
                        id={`${id}-query`}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={t("placeholder")}
                        autoComplete="off"
                        className="h-10"
                    />
                </div>
                <Button
                    type="submit"
                    variant="outline"
                    className="h-10 px-4"
                    disabled={pending || !query.trim()}
                >
                    {t("find")}
                </Button>
            </form>

            {results && results.length === 0 && (
                <p className="text-muted-foreground text-sm">
                    {t("noneFound")}
                </p>
            )}
            {results && results.length > 0 && !chosen && (
                <ul aria-label={t("results")} className="flex flex-col gap-1">
                    {results.map((p) => (
                        <li
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                            <span>
                                {p.fullName}
                                <span className="text-muted-foreground">
                                    {" · "}
                                    {p.householdName ?? t("noHousehold")}
                                </span>
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={t("chooseLabel", {
                                    name: p.fullName,
                                })}
                                onClick={() => setChosen(p)}
                            >
                                {t("choose")}
                            </Button>
                        </li>
                    ))}
                </ul>
            )}

            {chosen && (
                <div className="flex flex-col gap-3 text-sm">
                    {children(chosen, done)}
                    <div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setChosen(null)}
                        >
                            {t("chooseAnother")}
                        </Button>
                    </div>
                </div>
            )}
        </section>
    );
}
