"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { PersonPicker } from "@/components/admin/people/PersonPicker";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PersonChoice } from "@/lib/members/lookup";
import type { OrgChartBlock } from "@/lib/org-chart/blocks";
import {
    BLOCK_DESCRIPTION_MAX,
    BOARD_NAME_MAX,
    SORT_ORDER_MAX,
    blockDescriptionSchema,
    boardRoleSchema,
    boardSchema,
    type BlockDescriptionInput,
    type BoardInput,
    type BoardRoleInput,
} from "@/lib/validation/org-chart";
import { todayIso } from "@/lib/validation/person";
import {
    addTerm,
    createBoard,
    createBoardRole,
    endTerm,
    findPeople,
    setBoardArchived,
    setBoardRoleArchived,
    setGroupReportsTo,
    setTermReportsTo,
    updateBlockDescription,
    updateBoard,
    updateBoardRole,
    type OrgChartActionResult,
} from "./actions";

const FIELD =
    "border-input focus-visible:ring-ring/50 h-10 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3";

function ErrorBox({ result }: { result: OrgChartActionResult | null }) {
    const t = useTranslations("OrgChart");
    return result && !result.ok ? (
        <p
            role="alert"
            className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
        >
            {t(`errors.${result.error}`)}
        </p>
    ) : null;
}

/**
 * The two names and the display order, shared by the board and role forms (both
 * schemas have these three fields). Reads the surrounding form through FormProvider.
 */
function NameFields({ prefix }: { prefix: string }) {
    const t = useTranslations("OrgChart");
    const {
        register,
        formState: { errors },
    } = useFormContext<BoardRoleInput>();
    const field = (name: "nameVi" | "nameEn" | "sortOrder") => {
        const error = errors[name]?.message;
        return {
            id: `${prefix}-${name}`,
            ...(error
                ? {
                      "aria-invalid": true as const,
                      "aria-describedby": `${prefix}-${name}-error`,
                  }
                : {}),
        };
    };
    const message = (name: "nameVi" | "nameEn" | "sortOrder") =>
        errors[name]?.message && (
            <p
                id={`${prefix}-${name}-error`}
                className="text-destructive text-sm"
            >
                {t(`errors.${errors[name].message}`)}
            </p>
        );

    return (
        <>
            {(["nameVi", "nameEn"] as const).map((name) => (
                <div key={name} className="flex flex-col gap-2">
                    <Label htmlFor={`${prefix}-${name}`}>
                        {t(`fields.${name}`)}
                    </Label>
                    <Input
                        maxLength={BOARD_NAME_MAX}
                        className="h-10"
                        {...field(name)}
                        {...register(name)}
                    />
                    {message(name)}
                </div>
            ))}
            <p className="text-muted-foreground -mt-2 text-sm">
                {t("nameHint")}
            </p>
            <div className="flex flex-col gap-2">
                <Label htmlFor={`${prefix}-sortOrder`}>
                    {t("fields.sortOrder")}
                </Label>
                <Input
                    type="number"
                    min={0}
                    max={SORT_ORDER_MAX}
                    className="h-10 w-32"
                    {...field("sortOrder")}
                    {...register("sortOrder", { valueAsNumber: true })}
                />
                {message("sortOrder")}
            </div>
        </>
    );
}

const EMPTY_BOARD: BoardInput = {
    nameEn: "",
    nameVi: "",
    sortOrder: 100,
    includeGroupLeads: false,
    includeGroupDeputies: false,
    includeBoardId: "",
};

/** Add a board (no boardId) or change one: names, order, automatic members. */
export function BoardForm({
    boardId,
    defaults = EMPTY_BOARD,
    otherBoards,
}: {
    boardId?: string;
    defaults?: BoardInput;
    otherBoards: { id: string; name: string }[];
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const prefix = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<OrgChartActionResult | null>(null);
    const form = useForm<BoardInput>({
        resolver: zodResolver(boardSchema),
        defaultValues: defaults,
    });
    const {
        register,
        handleSubmit,
        reset,
        formState: { isDirty },
    } = form;

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = boardId
                ? await updateBoard(boardId, values)
                : await createBoard(values);
            setResult(res);
            if (!res.ok) return;
            reset(boardId ? values : EMPTY_BOARD);
            router.refresh();
        });
    });

    return (
        <FormProvider {...form}>
            <form
                onSubmit={onSubmit}
                noValidate
                aria-label={boardId ? t("editBoard") : t("addBoard")}
                className="flex max-w-xl flex-col gap-4"
            >
                <ErrorBox result={result} />
                {result?.ok && !isDirty && (
                    <p
                        aria-live="polite"
                        className="bg-success/10 text-success rounded-lg p-3 text-sm"
                    >
                        {boardId ? t("saved") : t("boardAdded")}
                    </p>
                )}
                <NameFields prefix={prefix} />
                <fieldset className="flex flex-col gap-2">
                    <legend className="mb-2 text-sm font-medium">
                        {t("fields.automatic")}
                    </legend>
                    {(
                        ["includeGroupLeads", "includeGroupDeputies"] as const
                    ).map((name) => (
                        <div key={name} className="flex items-center gap-2">
                            <input
                                id={`${prefix}-${name}`}
                                type="checkbox"
                                className="size-4"
                                {...register(name)}
                            />
                            <Label htmlFor={`${prefix}-${name}`}>
                                {t(`fields.${name}`)}
                            </Label>
                        </div>
                    ))}
                    <div className="mt-2 flex flex-col gap-2">
                        <Label htmlFor={`${prefix}-includeBoardId`}>
                            {t("fields.includeBoardId")}
                        </Label>
                        <select
                            id={`${prefix}-includeBoardId`}
                            className={FIELD}
                            {...register("includeBoardId")}
                        >
                            <option value="">{t("noBoard")}</option>
                            {otherBoards.map((b) => (
                                <option key={b.id} value={b.id}>
                                    {b.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </fieldset>
                <div>
                    <Button
                        type="submit"
                        size="lg"
                        className="h-10 px-4"
                        disabled={pending}
                    >
                        {boardId ? t("save") : t("createBoard")}
                    </Button>
                </div>
            </form>
        </FormProvider>
    );
}

const EMPTY_ROLE: BoardRoleInput = { nameEn: "", nameVi: "", sortOrder: 100 };

/** Add a role to a board (no roleId) or rename and reorder one. */
export function RoleForm({
    boardId,
    roleId,
    defaults = EMPTY_ROLE,
}: {
    boardId: string;
    roleId?: string;
    defaults?: BoardRoleInput;
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const prefix = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<OrgChartActionResult | null>(null);
    const form = useForm<BoardRoleInput>({
        resolver: zodResolver(boardRoleSchema),
        defaultValues: defaults,
    });
    const {
        handleSubmit,
        reset,
        formState: { isDirty },
    } = form;

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = roleId
                ? await updateBoardRole(roleId, values)
                : await createBoardRole(boardId, values);
            setResult(res);
            if (!res.ok) return;
            reset(roleId ? values : EMPTY_ROLE);
            router.refresh();
        });
    });

    return (
        <FormProvider {...form}>
            <form
                onSubmit={onSubmit}
                noValidate
                aria-label={roleId ? t("editRole") : t("addRole")}
                className="flex max-w-xl flex-col gap-4"
            >
                <ErrorBox result={result} />
                {result?.ok && !isDirty && (
                    <p
                        aria-live="polite"
                        className="bg-success/10 text-success rounded-lg p-3 text-sm"
                    >
                        {roleId ? t("saved") : t("roleAdded")}
                    </p>
                )}
                <NameFields prefix={prefix} />
                <div>
                    <Button
                        type="submit"
                        className="h-10 px-4"
                        disabled={pending}
                    >
                        {roleId ? t("save") : t("createRole")}
                    </Button>
                </div>
            </form>
        </FormProvider>
    );
}

/** The job description of one org chart block, in both languages (plan D28). */
export function BlockDescriptionForm({
    code,
    blockName,
    defaults,
}: {
    code: OrgChartBlock;
    blockName: string;
    defaults: BlockDescriptionInput;
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const prefix = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<OrgChartActionResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty },
    } = useForm<BlockDescriptionInput>({
        resolver: zodResolver(blockDescriptionSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await updateBlockDescription(code, values);
            setResult(res);
            if (!res.ok) return;
            reset(values);
            router.refresh();
        });
    });

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("descriptionOf", { block: blockName })}
            className="flex flex-col gap-3"
        >
            <ErrorBox result={result} />
            {result?.ok && !isDirty && (
                <p
                    aria-live="polite"
                    className="bg-success/10 text-success rounded-lg p-3 text-sm"
                >
                    {t("saved")}
                </p>
            )}
            {(["descriptionVi", "descriptionEn"] as const).map((name) => {
                const error = errors[name]?.message;
                return (
                    <div key={name} className="flex flex-col gap-2">
                        <Label htmlFor={`${prefix}-${name}`}>
                            {t(`fields.${name}`)}
                        </Label>
                        <textarea
                            id={`${prefix}-${name}`}
                            rows={3}
                            maxLength={BLOCK_DESCRIPTION_MAX}
                            className={`${FIELD} h-auto py-2`}
                            {...(error
                                ? {
                                      "aria-invalid": true,
                                      "aria-describedby": `${prefix}-${name}-error`,
                                  }
                                : {})}
                            {...register(name)}
                        />
                        {error && (
                            <p
                                id={`${prefix}-${name}-error`}
                                className="text-destructive text-sm"
                            >
                                {t(`errors.${error}`)}
                            </p>
                        )}
                    </div>
                );
            })}
            <div>
                <Button
                    type="submit"
                    className="h-10 px-4"
                    disabled={pending}
                    aria-label={t("saveDescriptionOf", { block: blockName })}
                >
                    {t("save")}
                </Button>
            </div>
        </form>
    );
}

/** Archive a board or role (it leaves the chart, history stays) or use it again. */
export function ArchiveButton({
    kind,
    id,
    archived,
    blocked = false,
}: {
    kind: "board" | "role";
    id: string;
    archived: boolean;
    /** A role still held by someone cannot be archived. */
    blocked?: boolean;
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const hintId = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<OrgChartActionResult | null>(null);
    const action = kind === "board" ? setBoardArchived : setBoardRoleArchived;

    return (
        <div className="flex flex-col gap-2">
            <div>
                <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4"
                    disabled={pending || (!archived && blocked)}
                    aria-describedby={hintId}
                    onClick={() =>
                        startTransition(async () => {
                            const res = await action(id, !archived);
                            setResult(res);
                            if (res.ok) router.refresh();
                        })
                    }
                >
                    {archived ? t(`restore.${kind}`) : t(`archive.${kind}`)}
                </Button>
            </div>
            <p id={hintId} className="text-muted-foreground text-sm">
                {archived
                    ? t("restoreHint")
                    : blocked
                      ? t("archiveNeedsNoHolders")
                      : t(`archiveHint.${kind}`)}
            </p>
            <ErrorBox result={result} />
        </div>
    );
}

/** Ends one holder's term on a chosen date (today by default), after confirming. */
export function EndTerm({
    termId,
    fullName,
    roleName,
}: {
    termId: string;
    fullName: string;
    roleName: string;
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const id = useId();
    // Read at confirm time: a date typed before the page finished loading still counts.
    const input = useRef<HTMLInputElement>(null);
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<OrgChartActionResult | null>(null);

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={id} className="sr-only">
                {t("endDateOf", { name: fullName })}
            </Label>
            <input
                id={id}
                ref={input}
                type="date"
                className={FIELD}
                defaultValue={todayIso()}
            />
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pending}
                        aria-label={t("endTermLabel", { name: fullName })}
                    >
                        {t("endTerm")}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t("endTermTitle")}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("endTermBody", {
                                name: fullName,
                                role: roleName,
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() =>
                                startTransition(async () => {
                                    const res = await endTerm(
                                        termId,
                                        input.current?.value ?? "",
                                    );
                                    setResult(res);
                                    if (res.ok) router.refresh();
                                })
                            }
                        >
                            {t("endTermConfirm")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {result && !result.ok && (
                <p role="alert" className="text-destructive w-full text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}

/** Find a person and give them this role from a start date. */
export function AddHolder({
    roleId,
    roleName,
}: {
    roleId: string;
    roleName: string;
}) {
    const t = useTranslations("OrgChart");
    return (
        <PersonPicker
            heading={t("addHolder", { role: roleName })}
            find={findPeople}
        >
            {(chosen, done) => (
                <AddChosen roleId={roleId} chosen={chosen} done={done} />
            )}
        </PersonPicker>
    );
}

function AddChosen({
    roleId,
    chosen,
    done,
}: {
    roleId: string;
    chosen: PersonChoice;
    done: () => void;
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const id = useId();
    const [startedOn, setStartedOn] = useState(todayIso);
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<OrgChartActionResult | null>(null);

    const add = () =>
        startTransition(async () => {
            const res = await addTerm(roleId, chosen.id, startedOn);
            setResult(res);
            if (res.ok) {
                done();
                router.refresh();
            }
        });

    return (
        <>
            <p className="font-medium">{chosen.fullName}</p>
            <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={id}>{t("startDate")}</Label>
                    <input
                        id={id}
                        type="date"
                        className={FIELD}
                        value={startedOn}
                        onChange={(e) => setStartedOn(e.target.value)}
                    />
                </div>
                <Button
                    type="button"
                    className="h-10 px-4"
                    disabled={pending || !startedOn}
                    onClick={add}
                >
                    {t("giveRole")}
                </Button>
            </div>
            <ErrorBox result={result} />
        </>
    );
}

/**
 * Who a board member or a group reports to (spec v1.2 US6): the lines of the drawn chart.
 * Read at save time: a choice made before the page finished loading still counts.
 */
export function ReportsTo({
    kind,
    id,
    name,
    current,
    choices,
}: {
    kind: "term" | "group";
    id: string;
    name: string;
    current: string | null;
    choices: { id: string; name: string }[];
}) {
    const t = useTranslations("OrgChart");
    const router = useRouter();
    const selectId = useId();
    const select = useRef<HTMLSelectElement>(null);
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<OrgChartActionResult | null>(null);

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={selectId} className="text-muted-foreground">
                {t("reportsTo")}
            </Label>
            <select
                id={selectId}
                ref={select}
                aria-label={t("reportsToOf", { name })}
                defaultValue={current ?? ""}
                className={FIELD}
            >
                <option value="">{t("reportsToNobody")}</option>
                {choices.map((c) => (
                    <option key={c.id} value={c.id}>
                        {c.name}
                    </option>
                ))}
            </select>
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                aria-label={t("saveReportsToOf", { name })}
                onClick={() =>
                    startTransition(async () => {
                        const value = select.current?.value || null;
                        const res =
                            kind === "term"
                                ? await setTermReportsTo(id, value)
                                : await setGroupReportsTo(id, value);
                        setResult(res);
                        if (res.ok) router.refresh();
                    })
                }
            >
                {t("save")}
            </Button>
            <p role="status" className="text-muted-foreground text-sm">
                {result?.ok ? t("saved") : ""}
            </p>
            {result && !result.ok && (
                <p role="alert" className="text-destructive w-full text-sm">
                    {t(`errors.${result.error}`)}
                </p>
            )}
        </div>
    );
}
