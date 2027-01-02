"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Ellipsis, Pencil, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ACTIVITIES, FAITHFULS, FAITHS } from "@/lib/members/filter";
import {
    EMAIL_MAX,
    FULL_NAME_MAX,
    PHONE_MAX,
    quickPersonSchema,
    type QuickPersonInput,
} from "@/lib/validation/person";
import { confirmConsent, deletePerson, updatePersonQuick } from "./actions";

/**
 * The end of a row of the member list (members.manage): a pencil that edits the details
 * used most in a popup, and a menu with the rest. The list stays where it is.
 */
export function MemberActions({
    id,
    version,
    confirmed,
    values,
    groups,
    deletedHref,
}: {
    id: string;
    version: number;
    /** The person agreed to their data being kept. */
    confirmed: boolean;
    values: QuickPersonInput;
    /** The groups they are in, for the reminder when they stop being active. */
    groups: string[];
    deletedHref: string;
}) {
    const t = useTranslations("Members");
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [asking, setAsking] = useState(false);
    const [deleting, startDelete] = useTransition();
    const [confirming, startConfirm] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const name = values.fullName;

    const confirm = () =>
        startConfirm(async () => {
            const res = await confirmConsent(id).catch(() => ({ ok: false }));
            setError(res.ok ? null : t("errors.failed"));
            if (res.ok) router.refresh();
        });
    const remove = () =>
        startDelete(async () => {
            const res = await deletePerson(id).catch(
                () => ({ ok: false, error: "failed" }) as const,
            );
            if (res.ok) router.push(deletedHref);
            else
                setError(
                    res.error === "hasAccount"
                        ? t("delete.hasAccount")
                        : t(`errors.${res.error}`),
                );
        });

    return (
        <div
            data-leaving={deleting || undefined}
            className="flex flex-col items-end gap-2"
        >
            <div className="flex items-center gap-1">
                <Dialog
                    open={editing}
                    onOpenChange={(open) => {
                        setEditing(open);
                        // Someone else may have saved meanwhile: start from the latest.
                        if (!open) router.refresh();
                    }}
                >
                    <DialogTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("editLabel", { name })}
                            title={t("editButton")}
                        >
                            <Pencil aria-hidden />
                        </Button>
                    </DialogTrigger>
                    <DialogContent
                        closeLabel={t("quick.close")}
                        aria-describedby={undefined}
                        className="max-w-xl"
                    >
                        <DialogHeader>
                            <DialogTitle className="break-words">
                                {t("editHeading", { name })}
                            </DialogTitle>
                        </DialogHeader>
                        <QuickForm
                            id={id}
                            version={version}
                            values={values}
                            groups={groups}
                            onSaved={() => {
                                setEditing(false);
                                router.refresh();
                            }}
                        />
                    </DialogContent>
                </Dialog>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("quick.actions", { name })}
                            pending={confirming || deleting}
                        >
                            <Ellipsis aria-hidden />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuItem asChild>
                            <Link href={`/admin/people/${id}`}>
                                <UserRound aria-hidden />
                                {t("quick.open")}
                            </Link>
                        </DropdownMenuItem>
                        {!confirmed && (
                            <DropdownMenuItem onSelect={confirm}>
                                <ShieldCheck aria-hidden />
                                {t("quick.confirm")}
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => setAsking(true)}
                        >
                            <Trash2 aria-hidden />
                            {t("delete.button")}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg max-w-sm rounded-md p-2 text-left text-sm"
                >
                    {error}
                </p>
            )}
            <AlertDialog open={asking} onOpenChange={setAsking}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t("delete.title", { name })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("delete.text")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t("delete.cancel")}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={remove}
                        >
                            {t("delete.button")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

/** The details used most; everything else is on the edit page. */
function QuickForm({
    id,
    version,
    values,
    groups,
    onSaved,
}: {
    id: string;
    version: number;
    values: QuickPersonInput;
    groups: string[];
    onSaved: () => void;
}) {
    const t = useTranslations("Members");
    const [pending, startTransition] = useTransition();
    const [failed, setFailed] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        control,
        formState: { errors },
    } = useForm<QuickPersonInput>({
        resolver: zodResolver(quickPersonSchema),
        defaultValues: values,
    });
    const activity = useWatch({ control, name: "activity" });
    const leaving = activity !== "active" && activity !== values.activity;

    const onSubmit = handleSubmit((input) => {
        setFailed(null);
        startTransition(async () => {
            const res = await updatePersonQuick(id, version, input).catch(
                () => ({ ok: false, error: "failed" }) as const,
            );
            if (res.ok) onSaved();
            else setFailed(res.error);
        });
    });
    const field = (
        name: Exclude<keyof QuickPersonInput, "consent">,
        control: (props: {
            id: string;
            "aria-invalid"?: true;
            "aria-describedby"?: string;
        }) => React.ReactNode,
        className?: string,
    ) => {
        const message = errors[name]?.message;
        return (
            <div className={`flex min-w-0 flex-col gap-2 ${className ?? ""}`}>
                <Label htmlFor={`quick-${name}`}>{t(`fields.${name}`)}</Label>
                {control({
                    id: `quick-${name}`,
                    ...(message && {
                        "aria-invalid": true,
                        "aria-describedby": `quick-${name}-error`,
                    }),
                })}
                {message && (
                    <p
                        id={`quick-${name}-error`}
                        className="text-destructive text-sm"
                    >
                        {t(`errors.${message}`)}
                    </p>
                )}
            </div>
        );
    };

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("editTitle")}
            className="flex flex-col gap-4"
        >
            {failed && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${failed}`)}
                </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                {field(
                    "fullName",
                    (p) => (
                        <Input
                            maxLength={FULL_NAME_MAX}
                            {...p}
                            {...register("fullName")}
                        />
                    ),
                    "sm:col-span-2",
                )}
                {field("phone", (p) => (
                    <Input
                        type="tel"
                        maxLength={PHONE_MAX}
                        {...p}
                        {...register("phone")}
                    />
                ))}
                {field("email", (p) => (
                    <Input
                        type="email"
                        maxLength={EMAIL_MAX}
                        {...p}
                        {...register("email")}
                    />
                ))}
                {field("faith", (p) => (
                    <NativeSelect
                        className="w-full"
                        {...p}
                        {...register("faith")}
                    >
                        {FAITHS.map((f) => (
                            <option key={f} value={f}>
                                {t(`faith.${f}`)}
                            </option>
                        ))}
                    </NativeSelect>
                ))}
                {field("activity", (p) => (
                    <NativeSelect
                        className="w-full"
                        {...p}
                        {...register("activity")}
                    >
                        {ACTIVITIES.map((a) => (
                            <option key={a} value={a}>
                                {t(`activity.${a}`)}
                            </option>
                        ))}
                    </NativeSelect>
                ))}
                {field("faithful", (p) => (
                    <NativeSelect
                        className="w-full"
                        {...p}
                        {...register("faithful")}
                    >
                        <option value="">{t("notGiven")}</option>
                        {FAITHFULS.map((f) => (
                            <option key={f} value={f}>
                                {t(`faithful.${f}`)}
                            </option>
                        ))}
                    </NativeSelect>
                ))}
            </div>
            {leaving && groups.length > 0 && (
                <p className="border-line bg-surface-muted rounded-md border p-3 text-sm">
                    {t("leaving.stillIn", { list: groups.join(", ") })}
                </p>
            )}
            <label className="flex items-start gap-2 text-sm">
                <input
                    type="checkbox"
                    className="mt-0.5 size-4"
                    {...register("consent")}
                />
                {t("quick.consent")}
            </label>
            <DialogFooter className="items-center sm:justify-between">
                <Link
                    href={`/admin/people/${id}/edit`}
                    className="text-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("quick.full")}
                </Link>
                <Button type="submit" pending={pending}>
                    {t("save")}
                </Button>
            </DialogFooter>
        </form>
    );
}
