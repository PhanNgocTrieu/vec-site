"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { DateField } from "@/components/admin/DateTimeFields";
import { NameCombobox } from "@/components/admin/NameCombobox";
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
import {
    addUnitPerson,
    orderPeople,
    removeLeader,
    updateUnitPerson,
    type LeaderActionError,
} from "./actions";
import type { Choice, UnitPerson } from "./chart";

/**
 * Adds a person to a block of the chart ("+"), or changes the one whose name is pressed: a
 * typed name with the members suggested, their position, a title, since when, and in a
 * ministry whether they lead it. For someone already there also: their place, their
 * member record, another unit, and taking them off.
 */
export function PersonDialog({
    unit,
    groupId,
    members,
    positions,
    person,
    order = [],
}: {
    /** The block or ministry, as named on the chart. */
    unit: string;
    /** The ministry; null in Head Unit and Core Team. */
    groupId: string | null;
    members: string[];
    /** The roles of this unit; with one there is nothing to choose. */
    positions: Choice[];
    /** The one to change; none: add. */
    person?: UnitPerson;
    /** Everyone ordered together with them; empty: no right to order. */
    order?: string[];
}) {
    const t = useTranslations("OrgChart");
    const tl = useTranslations("Leaders");
    const id = useId();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState<LeaderActionError | null>(null);
    const heading = person
        ? t("edit", { name: person.name })
        : t("add", { list: unit });
    const defaults: UnitPersonInput = {
        person: person?.name ?? "",
        roleId: person?.roleId ?? positions[0]?.value ?? "",
        title: person?.title ?? "",
        startedOn: person?.startedOn ?? "",
        leader: person?.leader ?? false,
    };
    const at = person ? order.indexOf(person.id) : -1;
    const move = (by: number) => {
        const ids = [...order];
        [ids[at], ids[at + by]] = [ids[at + by], ids[at]];
        setFailed(null);
        startTransition(async () => {
            const res = await orderPeople(ids);
            if (!res.ok) return setFailed("failed");
            router.refresh();
        });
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
            const res = person
                ? await updateUnitPerson(person.id, values)
                : await addUnitPerson(groupId, values);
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
                {person ? (
                    <button
                        type="button"
                        aria-label={heading}
                        className="hover:bg-surface-muted focus-visible:ring-ring max-w-full rounded-md px-1 py-0.5 outline-none focus-visible:ring-2"
                    >
                        <span className="text-heading font-medium break-words">
                            {person.name}
                        </span>
                    </button>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={heading}
                        title={heading}
                    >
                        <Plus aria-hidden />
                    </Button>
                )}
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
                        <Controller
                            control={control}
                            name="person"
                            render={({ field: { onChange, ...rest } }) => (
                                <NameCombobox
                                    id={`${id}-person`}
                                    maxLength={LEADER_NAME_MAX}
                                    placeholder={tl("personPlaceholder")}
                                    listLabel={tl("memberList")}
                                    options={members.map((name) => ({
                                        id: name,
                                        name,
                                    }))}
                                    {...invalid("person")}
                                    {...rest}
                                    selectedId={rest.value}
                                    onValueChange={onChange}
                                    onPick={(o) => onChange(o.name)}
                                />
                            )}
                        />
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
                    {groupId !== null && (
                        <label className="flex min-h-10 items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="accent-primary size-4"
                                {...register("leader")}
                            />
                            {t("leads", { unit })}
                        </label>
                    )}
                    {person && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                            {at >= 0 && order.length > 1 && (
                                <span className="flex items-center gap-1">
                                    <span className="text-ink-muted">
                                        {t("order")}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={t("up", {
                                            name: person.name,
                                        })}
                                        disabled={at === 0 || pending}
                                        onClick={() => move(-1)}
                                    >
                                        <ArrowUp aria-hidden />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={t("down", {
                                            name: person.name,
                                        })}
                                        disabled={
                                            at === order.length - 1 || pending
                                        }
                                        onClick={() => move(1)}
                                    >
                                        <ArrowDown aria-hidden />
                                    </Button>
                                </span>
                            )}
                            {person.personId && (
                                <Link
                                    href={`/admin/people/${person.personId}`}
                                    onClick={() => setOpen(false)}
                                    className="text-heading underline underline-offset-4"
                                >
                                    {t("profile")}
                                </Link>
                            )}
                            <Link
                                href={`/admin/leaders/${person.id}`}
                                onClick={() => setOpen(false)}
                                className="text-heading underline underline-offset-4"
                            >
                                {t("move")}
                            </Link>
                        </div>
                    )}
                    <DialogFooter className="items-center sm:justify-between">
                        {person ? (
                            <ConfirmDelete
                                action={removeLeader.bind(null, person.id)}
                                label={t("remove", { name: person.name })}
                                buttonLabel={t("removeConfirm")}
                                title={t("removeTitle", {
                                    name: person.name,
                                    list: unit,
                                })}
                                text={t("removeText")}
                                confirm={t("removeConfirm")}
                                cancel={t("cancel")}
                                errors={{
                                    failed: t("failed"),
                                    notFound: t("failed"),
                                }}
                            />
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
