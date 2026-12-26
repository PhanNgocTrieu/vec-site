"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { DateField } from "@/components/admin/DateTimeFields";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
    LEADER_NAME_MAX,
    LEADER_TITLE_MAX,
    unitPersonSchema,
    type UnitPersonInput,
} from "@/lib/validation/leaders";
import type { LeaderActionError, LeaderActionResult } from "./actions";
import type { Choice } from "./chart";

/**
 * Adds a person to a unit ("+") or changes one (the pencil): a typed name with the members
 * suggested, their position in the unit, a title and since when.
 */
export function PersonDialog({
    heading,
    members,
    positions,
    person,
    moveHref,
    save,
}: {
    heading: string;
    members: string[];
    /** The roles of this unit; with one there is nothing to choose. */
    positions: Choice[];
    /** The one to change; none: add. */
    person?: UnitPersonInput;
    /** The page that moves them to another unit. */
    moveHref?: string;
    save: (v: UnitPersonInput) => Promise<LeaderActionResult>;
}) {
    const t = useTranslations("OrgChart");
    const tl = useTranslations("Leaders");
    const id = useId();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState<LeaderActionError | null>(null);
    const defaults: UnitPersonInput = person ?? {
        person: "",
        roleId: positions[0]?.value ?? "",
        title: "",
        startedOn: "",
    };
    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors },
    } = useForm<UnitPersonInput>({
        resolver: zodResolver(unitPersonSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setFailed(null);
        startTransition(async () => {
            const res = await save(values);
            if (!res.ok) return setFailed(res.error);
            setOpen(false);
            router.refresh();
        });
    });

    const error = (name: keyof UnitPersonInput) =>
        errors[name]?.message && (
            <p id={`${id}-${name}-error`} className="text-destructive text-sm">
                {tl(`errors.${errors[name].message}`)}
            </p>
        );
    const invalid = (name: keyof UnitPersonInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${id}-${name}-error`,
              }
            : {};

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setFailed(null);
                if (next) reset(defaults);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant={person ? "ghost" : "default"}
                    size="icon-sm"
                    aria-label={heading}
                    title={heading}
                >
                    {person ? <Pencil aria-hidden /> : <Plus aria-hidden />}
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t("close")} aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{heading}</DialogTitle>
                </DialogHeader>
                <form
                    noValidate
                    aria-label={heading}
                    className="flex flex-col gap-4"
                    onSubmit={onSubmit}
                >
                    {failed && (
                        <p
                            role="alert"
                            className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                        >
                            {tl(`errors.${failed}`)}
                        </p>
                    )}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-person`}>
                            {tl("fields.person")}
                        </Label>
                        <Input
                            id={`${id}-person`}
                            list={`${id}-members`}
                            autoComplete="off"
                            maxLength={LEADER_NAME_MAX}
                            placeholder={tl("personPlaceholder")}
                            className="h-10"
                            {...invalid("person")}
                            {...register("person")}
                        />
                        <datalist id={`${id}-members`}>
                            {members.map((m) => (
                                <option key={m} value={m} />
                            ))}
                        </datalist>
                        {error("person")}
                    </div>
                    {positions.length !== 1 && (
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={`${id}-role`}>
                                {tl("fields.role")}
                            </Label>
                            <NativeSelect
                                id={`${id}-role`}
                                className="w-full"
                                {...invalid("roleId")}
                                {...register("roleId")}
                            >
                                {positions.length === 0 && (
                                    <option value="">{tl("chooseRole")}</option>
                                )}
                                {positions.map((r) => (
                                    <option key={r.value} value={r.value}>
                                        {r.label}
                                    </option>
                                ))}
                            </NativeSelect>
                            {error("roleId")}
                        </div>
                    )}
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-title`}>{t("position")}</Label>
                        <Input
                            id={`${id}-title`}
                            autoComplete="off"
                            maxLength={LEADER_TITLE_MAX}
                            placeholder={tl("titlePlaceholder")}
                            className="h-10"
                            {...invalid("title")}
                            {...register("title")}
                        />
                        {error("title")}
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-since`}>{t("since")}</Label>
                        <DateField
                            control={control}
                            name="startedOn"
                            id={`${id}-since`}
                            label={t("since")}
                            {...invalid("startedOn")}
                        />
                        {error("startedOn")}
                    </div>
                    <DialogFooter className="items-center sm:justify-between">
                        {moveHref ? (
                            <Link
                                href={moveHref}
                                onClick={() => setOpen(false)}
                                className="text-heading text-sm underline underline-offset-4"
                            >
                                {t("move")}
                            </Link>
                        ) : (
                            <span />
                        )}
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {t("save")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
