"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { ProgressBar } from "@/components/admin/ProgressBar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { TASK_STATUSES, type TaskStatus } from "@/lib/plans/progress";
import { cn } from "@/lib/utils";
import {
    subtaskSchema,
    taskSchema,
    TASK_NOTES_MAX,
    TASK_TITLE_MAX,
    type SubtaskInput,
    type TaskInput,
} from "@/lib/validation/plans";
import {
    createSubtask,
    createTask,
    deleteSubtask,
    deleteTask,
    saveTaskProgress,
    setSubtaskDone,
    updateSubtask,
    updateTask,
    type PlanResult,
} from "./actions";

type Choice = { value: string; label: string };

export type TaskView = {
    id: string;
    title: string;
    picId: string | null;
    picName: string | null;
    status: TaskStatus;
    notes: string;
    progress: number;
    subtasks: {
        id: string;
        title: string;
        assigneeId: string | null;
        assigneeName: string | null;
        done: boolean;
    }[];
};

function Message({ result }: { result: PlanResult | null }) {
    const t = useTranslations("Plans");
    if (!result || result.ok) return null;
    return (
        <p
            role="alert"
            className="bg-danger-bg text-danger-fg rounded-md p-2 text-sm"
        >
            {t(`errors.${result.error}`)}
        </p>
    );
}

/** Add a task with its PIC to a plan (plans.manage). */
export function AddTaskForm({
    planId,
    pics,
}: {
    planId: string;
    pics: Choice[];
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<PlanResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<TaskInput>({
        resolver: zodResolver(taskSchema),
        defaultValues: { title: "", picId: "" },
    });
    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await createTask(planId, values);
            setResult(res);
            if (!res.ok) return;
            reset();
            router.refresh();
        });
    });
    return (
        <form
            onSubmit={onSubmit}
            noValidate
            aria-label={t("task.add")}
            className="border-line bg-surface rounded-card flex flex-col gap-3 border p-4"
        >
            <h3 className="text-heading font-semibold">{t("task.add")}</h3>
            <Message result={result} />
            <div className="grid gap-3 md:grid-cols-[2fr_1fr_auto] md:items-end">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-title`}>{t("task.title")}</Label>
                    <Input
                        id={`${id}-title`}
                        maxLength={TASK_TITLE_MAX}
                        className="h-10"
                        aria-invalid={errors.title ? true : undefined}
                        {...register("title")}
                    />
                    {errors.title?.message && (
                        <p className="text-destructive text-sm">
                            {t(`errors.${errors.title.message}`)}
                        </p>
                    )}
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${id}-pic`}>{t("task.pic")}</Label>
                    <select
                        id={`${id}-pic`}
                        className={cn(NATIVE_FIELD, "h-10 w-full")}
                        aria-invalid={errors.picId ? true : undefined}
                        {...register("picId")}
                    >
                        <option value="">{t("task.choosePic")}</option>
                        {pics.map((p) => (
                            <option key={p.value} value={p.value}>
                                {p.label}
                            </option>
                        ))}
                    </select>
                    {errors.picId?.message && (
                        <p className="text-destructive text-sm">
                            {t(`errors.${errors.picId.message}`)}
                        </p>
                    )}
                </div>
                <Button type="submit" className="h-10 px-4" pending={pending}>
                    <Plus aria-hidden />
                    {t("task.addButton")}
                </Button>
            </div>
        </form>
    );
}

function SubtaskRow({
    subtask,
    canWork,
    members,
}: {
    subtask: TaskView["subtasks"][number];
    canWork: boolean;
    members: Choice[];
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [editing, setEditing] = useState(false);
    const [result, setResult] = useState<PlanResult | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<SubtaskInput>({
        resolver: zodResolver(subtaskSchema),
        defaultValues: {
            title: subtask.title,
            assigneeId: subtask.assigneeId ?? "",
        },
    });
    const save = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await updateSubtask(subtask.id, values);
            setResult(res);
            if (!res.ok) return;
            setEditing(false);
            router.refresh();
        });
    });
    const toggle = (done: boolean) => {
        setResult(null);
        startTransition(async () => {
            const res = await setSubtaskDone(subtask.id, done);
            setResult(res);
            if (res.ok) router.refresh();
        });
    };

    if (editing)
        return (
            <li data-subtask={subtask.id} className="flex flex-col gap-2 py-2">
                <Message result={result} />
                <form
                    onSubmit={save}
                    noValidate
                    aria-label={t("subtask.edit")}
                    className="grid gap-2 md:grid-cols-[2fr_1fr_auto] md:items-end"
                >
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${id}-title`}>
                            {t("subtask.title")}
                        </Label>
                        <Input
                            id={`${id}-title`}
                            maxLength={TASK_TITLE_MAX}
                            className="h-10"
                            aria-invalid={errors.title ? true : undefined}
                            {...register("title")}
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${id}-who`}>
                            {t("subtask.assignee")}
                        </Label>
                        <select
                            id={`${id}-who`}
                            className={cn(NATIVE_FIELD, "h-10 w-full")}
                            {...register("assigneeId")}
                        >
                            <option value="">{t("subtask.nobody")}</option>
                            {members.map((m) => (
                                <option key={m.value} value={m.value}>
                                    {m.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            type="submit"
                            className="h-10 px-4"
                            pending={pending}
                        >
                            {t("save")}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 px-4"
                            onClick={() => setEditing(false)}
                        >
                            {t("cancel")}
                        </Button>
                    </div>
                </form>
            </li>
        );

    return (
        <li
            data-subtask={subtask.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
        >
            <Checkbox
                id={`${id}-done`}
                checked={subtask.done}
                disabled={!canWork || pending}
                onCheckedChange={(on) => toggle(on === true)}
                aria-label={t("subtask.doneLabel", { title: subtask.title })}
            />
            <span
                className={cn(
                    "min-w-0 flex-1 break-words",
                    subtask.done && "text-ink-muted line-through",
                )}
            >
                {subtask.title}
                {subtask.assigneeName && (
                    <span className="text-ink-muted text-sm">
                        {" "}
                        · {t("subtask.givenTo", { name: subtask.assigneeName })}
                    </span>
                )}
            </span>
            {canWork && (
                <span className="flex items-center gap-1">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(true)}
                        aria-label={t("subtask.editLabel", {
                            title: subtask.title,
                        })}
                    >
                        <Pencil aria-hidden />
                        {t("edit")}
                    </Button>
                    <ConfirmDelete
                        action={deleteSubtask.bind(null, subtask.id)}
                        buttonLabel={t("delete")}
                        label={t("subtask.deleteLabel", {
                            title: subtask.title,
                        })}
                        title={t("subtask.deleteTitle")}
                        text={t("subtask.deleteBody")}
                        confirm={t("delete")}
                        cancel={t("cancel")}
                        errors={{
                            forbidden: t("errors.forbidden"),
                            notFound: t("errors.notFound"),
                            failed: t("errors.failed"),
                        }}
                    />
                </span>
            )}
            <Message result={result} />
        </li>
    );
}

/**
 * One task: its PIC, progress bar, status and notes, and subtasks. The PIC (and plan
 * managers) change them; everyone else reads. Managers also rename the task, change the PIC
 * and delete it.
 */
export function TaskCard({
    task,
    canManage,
    canWork,
    pics,
    members,
    afterDeleteHref,
}: {
    task: TaskView;
    canManage: boolean;
    canWork: boolean;
    pics: Choice[];
    members: Choice[];
    /** Where to go once the task is deleted (the task's own page has nothing left to show). */
    afterDeleteHref?: string;
}) {
    const t = useTranslations("Plans");
    const router = useRouter();
    const id = useId();
    const [pending, startTransition] = useTransition();
    const [status, setStatus] = useState<TaskStatus>(task.status);
    const [notes, setNotes] = useState(task.notes);
    const [saved, setSaved] = useState(false);
    const [result, setResult] = useState<PlanResult | null>(null);
    const [renaming, setRenaming] = useState(false);
    const [adding, setAdding] = useState(false);
    const hasSubtasks = task.subtasks.length > 0;

    const saveProgress = () => {
        setResult(null);
        setSaved(false);
        startTransition(async () => {
            const res = await saveTaskProgress(task.id, { status, notes });
            setResult(res);
            if (!res.ok) return;
            setSaved(true);
            router.refresh();
        });
    };

    const rename = useForm<TaskInput>({
        resolver: zodResolver(taskSchema),
        defaultValues: { title: task.title, picId: task.picId ?? "" },
    });
    const onRename = rename.handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await updateTask(task.id, values);
            setResult(res);
            if (!res.ok) return;
            setRenaming(false);
            router.refresh();
        });
    });

    const addSub = useForm<SubtaskInput>({
        resolver: zodResolver(subtaskSchema),
        defaultValues: { title: "", assigneeId: "" },
    });
    const onAddSub = addSub.handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await createSubtask(task.id, values);
            setResult(res);
            if (!res.ok) return;
            addSub.reset();
            setAdding(false);
            router.refresh();
        });
    });

    return (
        <article
            data-task={task.id}
            aria-labelledby={`${id}-title`}
            className="border-line bg-surface rounded-card flex flex-col gap-3 border p-4"
        >
            <header className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h3
                        id={`${id}-title`}
                        className="text-heading font-semibold break-words"
                    >
                        {task.title}
                    </h3>
                    <p className="text-ink-muted text-sm">
                        {task.picName
                            ? t("task.picIs", { name: task.picName })
                            : t("task.noPic")}
                    </p>
                </div>
                {canManage && (
                    <div className="flex items-center gap-1">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setRenaming((v) => !v)}
                            aria-label={t("task.editLabel", {
                                title: task.title,
                            })}
                        >
                            <Pencil aria-hidden />
                            {t("edit")}
                        </Button>
                        <ConfirmDelete
                            action={deleteTask.bind(null, task.id)}
                            doneHref={afterDeleteHref}
                            buttonLabel={t("delete")}
                            label={t("task.deleteLabel", { title: task.title })}
                            title={t("task.deleteTitle")}
                            text={t("task.deleteBody")}
                            confirm={t("delete")}
                            cancel={t("cancel")}
                            errors={{
                                forbidden: t("errors.forbidden"),
                                notFound: t("errors.notFound"),
                                failed: t("errors.failed"),
                            }}
                        />
                    </div>
                )}
            </header>

            <ProgressBar
                value={task.progress}
                label={t("task.progressLabel", { title: task.title })}
            />

            {renaming && (
                <form
                    onSubmit={onRename}
                    noValidate
                    aria-label={t("task.editForm")}
                    className="grid gap-2 md:grid-cols-[2fr_1fr_auto] md:items-end"
                >
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${id}-rt`}>{t("task.title")}</Label>
                        <Input
                            id={`${id}-rt`}
                            maxLength={TASK_TITLE_MAX}
                            className="h-10"
                            {...rename.register("title")}
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${id}-rp`}>{t("task.pic")}</Label>
                        <select
                            id={`${id}-rp`}
                            className={cn(NATIVE_FIELD, "h-10 w-full")}
                            {...rename.register("picId")}
                        >
                            <option value="">{t("task.choosePic")}</option>
                            {pics.map((p) => (
                                <option key={p.value} value={p.value}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <Button
                        type="submit"
                        className="h-10 px-4"
                        pending={pending}
                    >
                        {t("save")}
                    </Button>
                </form>
            )}

            {canWork && !hasSubtasks && (
                <div className="flex max-w-xs flex-col gap-1.5">
                    <Label htmlFor={`${id}-status`}>{t("task.status")}</Label>
                    <select
                        id={`${id}-status`}
                        className={cn(NATIVE_FIELD, "h-10 w-full")}
                        value={status}
                        onChange={(e) =>
                            setStatus(e.target.value as TaskStatus)
                        }
                    >
                        {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {t(`task.statuses.${s}`)}
                            </option>
                        ))}
                    </select>
                </div>
            )}
            {!canWork && !hasSubtasks && (
                <p className="text-sm">
                    {t("task.status")}: {t(`task.statuses.${task.status}`)}
                </p>
            )}

            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-notes`}>{t("task.notes")}</Label>
                {canWork ? (
                    <>
                        <textarea
                            id={`${id}-notes`}
                            rows={3}
                            maxLength={TASK_NOTES_MAX}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            aria-describedby={`${id}-notes-hint`}
                            className={cn(NATIVE_FIELD, "w-full py-2")}
                        />
                        <p
                            id={`${id}-notes-hint`}
                            className="text-muted-foreground text-sm"
                        >
                            {t("task.notesHint")}
                        </p>
                    </>
                ) : (
                    <p
                        id={`${id}-notes`}
                        className="text-sm whitespace-pre-wrap"
                    >
                        {task.notes || t("task.noNotes")}
                    </p>
                )}
            </div>
            {canWork && (
                <div className="flex flex-wrap items-center gap-3">
                    <Button
                        type="button"
                        className="h-10 px-4"
                        pending={pending}
                        onClick={saveProgress}
                    >
                        {t("task.saveProgress")}
                    </Button>
                    {saved && (
                        <p role="status" className="text-success-fg text-sm">
                            {t("task.saved")}
                        </p>
                    )}
                </div>
            )}

            <section aria-label={t("subtask.title")} className="flex flex-col">
                <h4 className="text-ink-muted text-sm font-semibold">
                    {t("subtask.heading")}
                </h4>
                {hasSubtasks ? (
                    <ul className="divide-line divide-y">
                        {task.subtasks.map((s) => (
                            <SubtaskRow
                                key={s.id}
                                subtask={s}
                                canWork={canWork}
                                members={members}
                            />
                        ))}
                    </ul>
                ) : (
                    <p className="text-ink-muted text-sm">
                        {t("subtask.empty")}
                    </p>
                )}
                {canWork && !adding && (
                    <div className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setAdding(true)}
                        >
                            <Plus aria-hidden />
                            {t("subtask.add")}
                        </Button>
                    </div>
                )}
                {canWork && adding && (
                    <form
                        onSubmit={onAddSub}
                        noValidate
                        aria-label={t("subtask.add")}
                        className="grid gap-2 pt-2 md:grid-cols-[2fr_1fr_auto] md:items-end"
                    >
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={`${id}-st`}>
                                {t("subtask.title")}
                            </Label>
                            <Input
                                id={`${id}-st`}
                                maxLength={TASK_TITLE_MAX}
                                className="h-10"
                                aria-invalid={
                                    addSub.formState.errors.title
                                        ? true
                                        : undefined
                                }
                                {...addSub.register("title")}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={`${id}-sw`}>
                                {t("subtask.assignee")}
                            </Label>
                            <select
                                id={`${id}-sw`}
                                className={cn(NATIVE_FIELD, "h-10 w-full")}
                                {...addSub.register("assigneeId")}
                            >
                                <option value="">{t("subtask.nobody")}</option>
                                {members.map((m) => (
                                    <option key={m.value} value={m.value}>
                                        {m.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                type="submit"
                                className="h-10 px-4"
                                pending={pending}
                            >
                                {t("subtask.addButton")}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                className="h-10 px-4"
                                onClick={() => setAdding(false)}
                            >
                                {t("cancel")}
                            </Button>
                        </div>
                    </form>
                )}
            </section>
            <Message result={result} />
        </article>
    );
}
