"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GENDERS } from "@/lib/members/filter";
import {
    memberChangeSchema,
    type MemberChangeInput,
} from "@/lib/validation/member-change";
import {
    ADDRESS_MAX,
    EMAIL_MAX,
    FULL_NAME_MAX,
    OTHER_NAME_MAX,
    PHONE_MAX,
} from "@/lib/validation/person";
import {
    requestMemberChange,
    type ChangeRequestResult,
} from "../../../actions";

const FIELD =
    "border-input focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3 aria-invalid:border-destructive";

type TextField = Exclude<keyof MemberChangeInput, "gender" | "address">;

/**
 * The basic details of a group member, prefilled with the record (004 US11). Sending
 * creates a request for approval; back to the group when sent.
 */
export function MemberChangeForm({
    groupId,
    personId,
    defaults,
}: {
    groupId: string;
    personId: string;
    defaults: MemberChangeInput;
}) {
    const t = useTranslations("MyGroups");
    const tm = useTranslations("Members");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<ChangeRequestResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<MemberChangeInput>({
        resolver: zodResolver(memberChangeSchema),
        defaultValues: defaults,
    });

    const send = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await requestMemberChange(groupId, personId, values);
            setResult(res);
            if (res.ok) router.push(`/admin/my-groups/${groupId}?done=sent`);
        });
    });

    const describe = (name: keyof MemberChangeInput) =>
        errors[name]
            ? {
                  "aria-invalid": true as const,
                  "aria-describedby": `${name}-error`,
              }
            : {};
    const error = (name: keyof MemberChangeInput) => {
        const message = errors[name]?.message;
        return (
            message && (
                <p id={`${name}-error`} className="text-destructive text-sm">
                    {tm(`errors.${message}`)}
                </p>
            )
        );
    };
    const text = (
        name: TextField,
        maxLength: number,
        { type = "text", required = false } = {},
    ) => (
        <div className="flex flex-col gap-2">
            <Label htmlFor={name}>
                {tm(`fields.${name}`)}
                {required && <span aria-hidden> *</span>}
            </Label>
            <Input
                id={name}
                type={type}
                maxLength={maxLength}
                className="h-10"
                aria-required={required || undefined}
                {...describe(name)}
                {...register(name)}
            />
            {error(name)}
        </div>
    );

    return (
        <form
            onSubmit={send}
            noValidate
            className="flex max-w-2xl flex-col gap-6"
        >
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                {text("fullName", FULL_NAME_MAX, { required: true })}
                {text("otherName", OTHER_NAME_MAX)}
                <div className="flex flex-col gap-2">
                    <Label htmlFor="gender">{tm("fields.gender")}</Label>
                    <select
                        id="gender"
                        className={`${FIELD} h-10`}
                        {...describe("gender")}
                        {...register("gender")}
                    >
                        <option value="">{tm("notGiven")}</option>
                        {GENDERS.map((g) => (
                            <option key={g} value={g}>
                                {tm(`gender.${g}`)}
                            </option>
                        ))}
                    </select>
                </div>
                {text("birthDate", 10, { type: "date" })}
                {text("phone", PHONE_MAX, { type: "tel" })}
                {text("email", EMAIL_MAX, { type: "email" })}
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="address">{tm("fields.address")}</Label>
                <textarea
                    id="address"
                    rows={2}
                    maxLength={ADDRESS_MAX}
                    className={`${FIELD} py-2`}
                    {...describe("address")}
                    {...register("address")}
                />
                {error("address")}
            </div>
            <div>
                <Button
                    type="submit"
                    size="lg"
                    className="h-10 px-4"
                    disabled={pending}
                >
                    {t("send")}
                </Button>
            </div>
        </form>
    );
}
