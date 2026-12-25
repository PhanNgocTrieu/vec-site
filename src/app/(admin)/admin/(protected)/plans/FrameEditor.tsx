"use client";

import {
    AlignLeft,
    ArrowDown,
    ArrowUp,
    ChevronDown,
    ChevronRight,
    Clock,
    ListChecks,
    Plus,
    StickyNote,
    Trash2,
    UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
    FRAME_TITLE_MAX,
    ITEM_DETAILS_MAX,
    ITEM_NOTE_MAX,
    ITEM_TITLE_MAX,
    type ProgramItemValues,
} from "@/lib/validation/plans";
import {
    addProgramFrame,
    addProgramItem,
    deleteProgramFrame,
    deleteProgramItem,
    moveProgramItem,
    renameProgramFrame,
    saveProgramItem,
    type PlanResult,
} from "./actions";
import type { ProgramFrameData } from "./sheet";

type Choice = { value: string; label: string };
type Choices = { departments: Choice[]; leaders: Choice[] };
type Item = ProgramFrameData["items"][number];

/** Time, item, details, PIC, note and the row buttons, side by side on a wide screen. */
const COLUMNS =
    "xl:grid-cols-[10.5rem_minmax(0,1.1fr)_minmax(0,1.3fr)_12rem_minmax(0,1fr)_7.5rem] xl:gap-0";

/** A cell of the grid: ruled off from its neighbour on a wide screen. */
const CELL = "xl:border-line xl:border-r xl:p-1.5";

/**
 * A field that reads as a cell of a table on a wide screen: its border shows only on hover
 * and focus. On a narrow screen it keeps the look of a form field.
 */
const BARE =
    "text-sm md:text-sm xl:border-transparent xl:bg-transparent xl:shadow-none xl:hover:border-input xl:focus-visible:border-ring dark:xl:bg-transparent";

const HEADINGS = [
    ["slot", Clock],
    ["title", ListChecks],
    ["details", AlignLeft],
    ["picId", UserRound],
    ["note", StickyNote],
] as const;

/** "Lê Hoàng Long" → "LL", for the small round mark before a PIC. */
const initials = (name: string) => {
    const words = name.trim().split(/\s+/);
    const last = words.length > 1 ? words[words.length - 1][0] : "";
    return `${words[0]?.[0] ?? ""}${last}`.toUpperCase();
};

function PicMark({ name }: { name: string }) {
    return (
        <span
            aria-hidden
            className="bg-gold-soft text-heading flex size-6 shrink-0 items-center justify-center rounded-full text-[0.625rem] font-semibold"
        >
            {initials(name)}
        </span>
    );
}

/** Runs a server action, keeps its error, and reloads the page's data when it worked. */
function useAction() {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const run = (action: () => Promise<PlanResult>, onFail?: () => void) => {
        setError(null);
        startTransition(async () => {
            const res = await action();
            if (!res.ok) {
                onFail?.();
                return setError(res.error);
            }
            router.refresh();
        });
    };
    return { run, pending, error, setError };
}

function ErrorText({ error }: { error: string | null }) {
    const t = useTranslations("Plans");
    if (!error) return null;
    return (
        <p
            role="alert"
            className="bg-danger-bg text-danger-fg rounded-md p-2 text-sm"
        >
            {t(`errors.${error}`)}
        </p>
    );
}

/** "+": a new frame, named "Day n", with one blank row. */
export function AddFrameButton({
    planId,
    count,
}: {
    planId: string;
    count: number;
}) {
    const t = useTranslations("Plans");
    const { run, pending, error } = useAction();
    return (
        <>
            <Button
                type="button"
                aria-label={t("frame.addFrame")}
                pending={pending}
                onClick={() =>
                    run(() =>
                        addProgramFrame(
                            planId,
                            t("frame.dayName", { n: count + 1 }),
                        ),
                    )
                }
            >
                <Plus aria-hidden />
                {t("frame.addFrame")}
            </Button>
            <ErrorText error={error} />
        </>
    );
}

/** A cell of a row; its name is shown above it on a narrow screen. */
function Cell({ name, children }: { name: string; children: React.ReactNode }) {
    return (
        <div className={cn("flex min-w-0 flex-col gap-1", CELL)}>
            <span aria-hidden className="text-ink-muted text-xs xl:hidden">
                {name}
            </span>
            {children}
        </div>
    );
}

/** One row, edited in place: each cell is saved when the user leaves it. */
function Row({
    item,
    index,
    count,
    choices,
}: {
    item: Item;
    index: number;
    count: number;
    choices: Choices;
}) {
    const t = useTranslations("Plans");
    const { run, pending, error, setError } = useAction();
    const initial: ProgramItemValues = {
        startTime: item.startTime?.slice(0, 5) ?? "",
        endTime: item.endTime?.slice(0, 5) ?? "",
        title: item.title ?? "",
        details: item.details ?? "",
        pic: item.pic,
        note: item.note ?? "",
    };
    const [values, setValues] = useState(initial);
    /** What the database holds, so leaving an untouched cell saves nothing. */
    const [saved, setSaved] = useState(initial);

    const n = index + 1;
    const name = values.title || t("frame.row", { n });
    const label = (field: string) =>
        t("frame.cellLabel", { field: t(`frame.fields.${field}`), n });
    const set = (field: keyof ProgramItemValues, value: string) =>
        setValues((v) => ({ ...v, [field]: value }));

    const send = (patch: Partial<ProgramItemValues>) => {
        const before = saved;
        setSaved({ ...before, ...patch });
        run(
            () => saveProgramItem(item.id, patch),
            () => setSaved(before),
        );
    };
    const save = (field: keyof ProgramItemValues, value: string) => {
        if (value !== saved[field]) send({ [field]: value });
    };
    /** Start and end go together: they are checked against each other. */
    const saveTimes = () => {
        const { startTime, endTime } = values;
        if (startTime === saved.startTime && endTime === saved.endTime) return;
        if (startTime && endTime && endTime < startTime)
            return setError("endsBeforeStart");
        setError(null);
        send({ startTime, endTime });
    };
    const bind = (field: keyof ProgramItemValues) => ({
        value: values[field],
        "aria-label": label(field),
        onChange: (e: { target: { value: string } }) =>
            set(field, e.target.value),
        onBlur: (e: { target: { value: string } }) =>
            save(field, e.target.value),
    });
    const time = (field: "startTime" | "endTime") => (
        <Input
            type="time"
            className={cn(
                BARE,
                "tabular h-9 min-w-0 flex-1 px-1.5 [&::-webkit-calendar-picker-indicator]:hidden",
            )}
            {...bind(field)}
            onBlur={saveTimes}
        />
    );
    const area = (field: "title" | "details" | "note", max: number) => (
        <textarea
            rows={1}
            maxLength={max}
            placeholder="-"
            className={cn(
                NATIVE_FIELD,
                BARE,
                "field-sizing-content min-h-9 w-full resize-none px-2 py-1.5",
                field === "title" && "text-heading font-medium",
            )}
            {...bind(field)}
            // The item is one line that wraps: Enter saves instead of breaking it.
            onKeyDown={
                field === "title"
                    ? (e) => {
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          e.currentTarget.blur();
                      }
                    : undefined
            }
        />
    );
    const known = [...choices.departments, ...choices.leaders].some(
        (c) => c.value === values.pic,
    );
    const picLabel =
        [...choices.departments, ...choices.leaders].find(
            (c) => c.value === values.pic,
        )?.label ?? item.picName;
    const options = (list: Choice[]) =>
        list.map((c) => (
            <option key={c.value} value={c.value}>
                {c.label}
            </option>
        ));

    return (
        <li data-frame-item className="hover:bg-surface-muted/40">
            <div
                className={cn("grid gap-2 p-3 sm:grid-cols-2 xl:p-0", COLUMNS)}
            >
                <Cell name={t("frame.fields.slot")}>
                    <div className="flex items-center">
                        {time("startTime")}
                        <span aria-hidden className="text-ink-muted">
                            –
                        </span>
                        {time("endTime")}
                    </div>
                </Cell>
                <Cell name={t("frame.fields.title")}>
                    {area("title", ITEM_TITLE_MAX)}
                </Cell>
                <Cell name={t("frame.fields.details")}>
                    {area("details", ITEM_DETAILS_MAX)}
                </Cell>
                <Cell name={t("frame.fields.picId")}>
                    <div className="flex items-center gap-1">
                        {values.pic && picLabel && <PicMark name={picLabel} />}
                        <NativeSelect
                            className={cn(BARE, "h-9 w-full min-w-0 pl-2")}
                            title={
                                values.pic ? (picLabel ?? undefined) : undefined
                            }
                            aria-label={label("picId")}
                            value={values.pic}
                            onChange={(e) => {
                                set("pic", e.target.value);
                                save("pic", e.target.value);
                            }}
                        >
                            <option value="">-</option>
                            {/* No longer a department or leader: kept by name. */}
                            {values.pic && !known && (
                                <option value={values.pic}>
                                    {item.picName}
                                </option>
                            )}
                            <optgroup label={t("frame.departments")}>
                                {options(choices.departments)}
                            </optgroup>
                            <optgroup label={t("frame.leaders")}>
                                {options(choices.leaders)}
                            </optgroup>
                        </NativeSelect>
                    </div>
                </Cell>
                <Cell name={t("frame.fields.note")}>
                    {area("note", ITEM_NOTE_MAX)}
                </Cell>
                <div className="flex items-start justify-end gap-0.5 xl:p-1.5">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("frame.moveUp", { title: name })}
                        disabled={index === 0 || pending}
                        onClick={() =>
                            run(() => moveProgramItem(item.id, true))
                        }
                    >
                        <ArrowUp aria-hidden />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("frame.moveDown", { title: name })}
                        disabled={index === count - 1 || pending}
                        onClick={() =>
                            run(() => moveProgramItem(item.id, false))
                        }
                    >
                        <ArrowDown aria-hidden />
                    </Button>
                    <ConfirmDelete
                        action={deleteProgramItem.bind(null, item.id)}
                        buttonLabel={<Trash2 aria-hidden />}
                        label={t("frame.deleteLabel", { title: name })}
                        title={t("frame.deleteTitle", { title: name })}
                        text={t("frame.deleteText")}
                        confirm={t("delete")}
                        cancel={t("cancel")}
                        errors={{
                            notFound: t("errors.notFound"),
                            failed: t("errors.failed"),
                            forbidden: t("errors.forbidden"),
                        }}
                    />
                </div>
            </div>
            {error && (
                <div className="p-2">
                    <ErrorText error={error} />
                </div>
            )}
        </li>
    );
}

/** The same row for who may only read: text, "-" when empty. */
function ReadRow({ item }: { item: Item }) {
    const t = useTranslations("Plans");
    const hhmm = (v: string | null) => v?.slice(0, 5) ?? "";
    const time = item.endTime
        ? `${hhmm(item.startTime)}–${hhmm(item.endTime)}`
        : hhmm(item.startTime);
    const cells: [string, string | null][] = [
        ["slot", time],
        ["title", item.title],
        ["details", item.details],
        ["picId", item.picName],
        ["note", item.note],
    ];
    return (
        <li
            data-frame-item
            className={cn("grid gap-1 p-3 text-sm xl:p-0", COLUMNS)}
        >
            {cells.map(([field, value]) => (
                <p
                    key={field}
                    className={cn(
                        "break-words whitespace-pre-wrap xl:px-3 xl:py-3",
                        CELL,
                    )}
                >
                    <span className="text-ink-muted xl:sr-only">
                        {t(`frame.fields.${field}`)}:{" "}
                    </span>
                    {value || "-"}
                </p>
            ))}
        </li>
    );
}

/**
 * One program frame: its name and its rows. `choices` is null for who may only read
 * (plans.view without plans.manage).
 */
export function FrameEditor({
    planId,
    frame,
    choices,
}: {
    planId: string;
    frame: ProgramFrameData;
    choices: Choices | null;
}) {
    const t = useTranslations("Plans");
    const { run, pending, error } = useAction();
    const [title, setTitle] = useState(frame.title);
    const [open, setOpen] = useState(true);
    const body = useId();
    const saved = useRef(frame.title);

    const rename = () => {
        const next = title.trim();
        if (!next) return setTitle(saved.current);
        if (next === saved.current) return;
        saved.current = next;
        run(() => renameProgramFrame(frame.id, next));
    };

    return (
        <section
            aria-label={title}
            data-program-frame
            className="flex flex-col gap-1 px-3 py-3 md:px-4"
        >
            <div className="bg-surface-muted flex items-center gap-2 rounded-lg px-2 py-1.5">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-expanded={open}
                    aria-controls={body}
                    aria-label={t(open ? "frame.hideRows" : "frame.showRows", {
                        frame: title,
                    })}
                    onClick={() => setOpen((v) => !v)}
                >
                    {open ? (
                        <ChevronDown aria-hidden />
                    ) : (
                        <ChevronRight aria-hidden />
                    )}
                </Button>
                <span aria-hidden className="bg-gold h-5 w-1 rounded-full" />
                {choices ? (
                    <Input
                        aria-label={t("frame.name")}
                        className="hover:border-input text-heading field-sizing-content h-8 w-auto max-w-[16rem] min-w-24 border-transparent bg-transparent px-1.5 font-semibold shadow-none dark:bg-transparent"
                        maxLength={FRAME_TITLE_MAX}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onBlur={rename}
                    />
                ) : (
                    <h3 className="text-heading font-semibold break-words">
                        {frame.title}
                    </h3>
                )}
                <span className="bg-surface text-ink-muted tabular rounded-md px-2 py-0.5 text-xs font-semibold">
                    {frame.items.length}
                </span>
                {choices && (
                    <div className="ml-auto flex items-center gap-1">
                        <ConfirmDelete
                            action={deleteProgramFrame.bind(null, frame.id)}
                            buttonLabel={<Trash2 aria-hidden />}
                            label={t("frame.deleteFrameLabel", {
                                frame: title,
                            })}
                            title={t("frame.deleteFrameTitle", {
                                frame: title,
                            })}
                            text={t("frame.deleteFrameText")}
                            confirm={t("delete")}
                            cancel={t("cancel")}
                            errors={{
                                notFound: t("errors.notFound"),
                                failed: t("errors.failed"),
                                forbidden: t("errors.forbidden"),
                            }}
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("frame.addRowLabel", {
                                frame: title,
                            })}
                            title={t("frame.addRow")}
                            pending={pending}
                            onClick={() => {
                                setOpen(true);
                                run(() => addProgramItem(planId, frame.id));
                            }}
                        >
                            <Plus aria-hidden />
                        </Button>
                    </div>
                )}
            </div>
            <div id={body} hidden={!open}>
                <div
                    aria-hidden
                    className={cn(
                        "text-ink-muted border-line hidden border-b text-sm xl:grid",
                        COLUMNS,
                    )}
                >
                    {HEADINGS.map(([field, Icon]) => (
                        <span
                            key={field}
                            className={cn(
                                "flex items-center gap-2 px-3 py-2",
                                CELL,
                                "xl:px-3 xl:py-2",
                            )}
                        >
                            <Icon className="size-4 shrink-0" />
                            {t(`frame.fields.${field}`)}
                        </span>
                    ))}
                </div>
                <ul className="divide-line border-line divide-y border-b">
                    {frame.items.map((item, i) =>
                        choices ? (
                            <Row
                                key={item.id}
                                item={item}
                                index={i}
                                count={frame.items.length}
                                choices={choices}
                            />
                        ) : (
                            <ReadRow key={item.id} item={item} />
                        ),
                    )}
                </ul>
            </div>
            <ErrorText error={error} />
        </section>
    );
}
