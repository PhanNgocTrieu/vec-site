"use client";

import {
    AlignLeft,
    ArrowDown,
    ArrowUp,
    ChevronDown,
    ChevronRight,
    Clock,
    Link2,
    ListChecks,
    Plus,
    StickyNote,
    Trash2,
    Unlink2,
    UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NATIVE_FIELD } from "@/components/ui/native-field";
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
    addProgramItemInSlot,
    deleteProgramFrame,
    deleteProgramItem,
    mergeProgramItem,
    moveProgramItem,
    renameProgramFrame,
    saveProgramItem,
} from "./actions";
import { BARE, CELL } from "./cells";
import type { PicOptions } from "./pic";
import { PicSelect } from "./PicSelect";
import type { ProgramFrameData } from "./sheet";
import { timeSlots } from "./slots";
import { ErrorText, useAction } from "./useAction";

type Item = ProgramFrameData["items"][number];
type RowValues = Pick<
    Required<ProgramItemValues>,
    "title" | "details" | "pic" | "note"
>;

/**
 * On a wide screen: the time of the slot, then its rows (program, details, PIC, note and the
 * row buttons). The two row templates add up to the header's, so the columns line up.
 */
const COLUMNS =
    "xl:grid-cols-[9rem_minmax(0,1.2fr)_minmax(0,1.5fr)_11rem_minmax(0,0.85fr)_5.5rem] xl:gap-0";
const SLOT = "xl:grid xl:grid-cols-[9rem_minmax(0,1fr)]";
const ROW_COLUMNS =
    "xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_11rem_minmax(0,0.85fr)_5.5rem] xl:gap-0";

const HEADINGS = [
    ["slot", Clock],
    ["title", ListChecks],
    ["details", AlignLeft],
    ["picId", UserRound],
    ["note", StickyNote],
] as const;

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

type Position = {
    /** The row's place in the frame, from 0. */
    index: number;
    /** Whether it can go up or down (inside its slot, or with it). */
    up: boolean;
    down: boolean;
};

/** The start and end of a slot, held by its first row. */
function SlotTime({ item, n }: { item: Item; n: number }) {
    const t = useTranslations("Plans");
    const { run, error, setError } = useAction();
    const initial = {
        startTime: item.startTime?.slice(0, 5) ?? "",
        endTime: item.endTime?.slice(0, 5) ?? "",
    };
    const [values, setValues] = useState(initial);
    /** What the database holds, so leaving an untouched field saves nothing. */
    const [saved, setSaved] = useState(initial);

    /** Start and end go together: they are checked against each other. */
    const save = () => {
        const { startTime, endTime } = values;
        if (startTime === saved.startTime && endTime === saved.endTime) return;
        if (startTime && endTime && endTime < startTime)
            return setError("endsBeforeStart");
        setError(null);
        const before = saved;
        setSaved(values);
        run(
            () => saveProgramItem(item.id, values),
            () => setSaved(before),
        );
    };
    const time = (field: "startTime" | "endTime") => (
        <Input
            type="time"
            className={cn(
                BARE,
                "tabular h-9 w-auto px-1 [&::-webkit-calendar-picker-indicator]:hidden",
            )}
            value={values[field]}
            aria-label={t("frame.cellLabel", {
                field: t(`frame.fields.${field}`),
                n,
            })}
            onChange={(e) =>
                setValues((v) => ({ ...v, [field]: e.target.value }))
            }
            onBlur={save}
        />
    );
    return (
        <>
            {/* Wraps to two lines where the browser shows AM/PM. */}
            <div className="flex flex-wrap items-center">
                {time("startTime")}
                <span aria-hidden className="text-ink-muted">
                    –
                </span>
                {time("endTime")}
            </div>
            <ErrorText error={error} />
        </>
    );
}

/** A time slot: its time once, beside all of its programs. */
function Slot({
    rows,
    first,
    last,
    offset,
    choices,
}: {
    rows: Item[];
    /** The first or last slot of the frame. */
    first: boolean;
    last: boolean;
    /** How many rows come before this slot. */
    offset: number;
    choices: PicOptions;
}) {
    const t = useTranslations("Plans");
    const { run, pending, error } = useAction();
    const head = rows[0];
    const n = offset + 1;
    const shared = rows.length > 1;
    const moveSlot = (up: boolean) => {
        const label = t(up ? "frame.moveSlotUp" : "frame.moveSlotDown", { n });
        return (
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                title={label}
                disabled={(up ? first : last) || pending}
                onClick={() => run(() => moveProgramItem(head.id, up, true))}
            >
                {up ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
            </Button>
        );
    };
    const add = t("frame.addInSlot", { n });
    return (
        <li data-frame-slot className={SLOT}>
            <div
                className={cn(
                    "flex min-w-0 flex-col gap-1 p-3",
                    CELL,
                    "xl:p-1.5",
                )}
            >
                <span aria-hidden className="text-ink-muted text-xs xl:hidden">
                    {t("frame.fields.slot")}
                </span>
                <SlotTime item={head} n={n} />
                {shared && (
                    <div className="flex items-center justify-center gap-0.5">
                        {moveSlot(true)}
                        {moveSlot(false)}
                    </div>
                )}
                <ErrorText error={error} />
            </div>
            <ul className="divide-line divide-y">
                {rows.map((item, i) => (
                    <Row
                        key={item.id}
                        item={item}
                        index={offset + i}
                        up={shared ? i > 0 : !first}
                        down={shared ? i < rows.length - 1 : !last}
                        choices={choices}
                        footer={
                            i === rows.length - 1 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="self-start"
                                    aria-label={add}
                                    title={add}
                                    pending={pending}
                                    onClick={() =>
                                        run(() => addProgramItemInSlot(head.id))
                                    }
                                >
                                    <Plus aria-hidden />
                                </Button>
                            )
                        }
                    />
                ))}
            </ul>
        </li>
    );
}

/** One program, edited in place: each cell is saved when the user leaves it. */
function Row({
    item,
    index,
    up,
    down,
    choices,
    footer,
}: Position & {
    item: Item;
    choices: PicOptions;
    /** Under the program: "+" on the last row of a time slot. */
    footer?: React.ReactNode;
}) {
    const t = useTranslations("Plans");
    const { run, pending, error } = useAction();
    const initial: RowValues = {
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
    const mergeLabel = t(item.sameSlot ? "frame.split" : "frame.merge", {
        title: name,
    });
    const label = (field: string) =>
        t("frame.cellLabel", { field: t(`frame.fields.${field}`), n });
    const set = (field: keyof RowValues, value: string) =>
        setValues((v) => ({ ...v, [field]: value }));

    const save = (field: keyof RowValues, value: string) => {
        if (value === saved[field]) return;
        const before = saved;
        setSaved({ ...before, [field]: value });
        run(
            () => saveProgramItem(item.id, { [field]: value }),
            () => setSaved(before),
        );
    };
    const bind = (field: keyof RowValues) => ({
        value: values[field],
        "aria-label": label(field),
        onChange: (e: { target: { value: string } }) =>
            set(field, e.target.value),
        onBlur: (e: { target: { value: string } }) =>
            save(field, e.target.value),
    });
    const area = (field: "title" | "details" | "note", max: number) => (
        <textarea
            // Browsers without field-sizing still show every line.
            rows={values[field].split("\n").length}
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
    return (
        <li data-frame-item className="hover:bg-surface-muted/40">
            <div
                className={cn(
                    "grid gap-2 p-3 sm:grid-cols-2 xl:p-0",
                    ROW_COLUMNS,
                )}
            >
                <Cell name={t("frame.fields.title")}>
                    {area("title", ITEM_TITLE_MAX)}
                    {footer}
                </Cell>
                <Cell name={t("frame.fields.details")}>
                    {area("details", ITEM_DETAILS_MAX)}
                </Cell>
                <Cell name={t("frame.fields.picId")}>
                    <PicSelect
                        value={saved.pic}
                        name={item.picName}
                        options={choices}
                        label={label("picId")}
                        onSave={(pic) => {
                            set("pic", pic);
                            save("pic", pic);
                        }}
                    />
                </Cell>
                <Cell name={t("frame.fields.note")}>
                    {area("note", ITEM_NOTE_MAX)}
                </Cell>
                <div className="flex items-start justify-end gap-0.5 xl:grid xl:grid-cols-2 xl:content-start xl:justify-items-center xl:p-1">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("frame.moveUp", { title: name })}
                        disabled={!up || pending}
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
                        disabled={!down || pending}
                        onClick={() =>
                            run(() => moveProgramItem(item.id, false))
                        }
                    >
                        <ArrowDown aria-hidden />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={mergeLabel}
                        title={mergeLabel}
                        disabled={index === 0 || pending}
                        onClick={() =>
                            run(() => mergeProgramItem(item.id, !item.sameSlot))
                        }
                    >
                        {item.sameSlot ? (
                            <Unlink2 aria-hidden />
                        ) : (
                            <Link2 aria-hidden />
                        )}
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

/** The same slot for who may only read: text, "-" when empty. */
function ReadSlot({ rows }: { rows: Item[] }) {
    const t = useTranslations("Plans");
    const hhmm = (v: string | null) => v?.slice(0, 5) ?? "";
    const { startTime, endTime } = rows[0];
    const time = endTime
        ? `${hhmm(startTime)}–${hhmm(endTime)}`
        : hhmm(startTime);
    const cell = (field: string, value: string | null) => (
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
    );
    return (
        <li data-frame-slot className={cn("p-3 text-sm xl:p-0", SLOT)}>
            {cell("slot", time)}
            <ul className="divide-line divide-y">
                {rows.map((item) => (
                    <li
                        key={item.id}
                        data-frame-item
                        className={cn("grid gap-1 py-2 xl:py-0", ROW_COLUMNS)}
                    >
                        {cell("title", item.title)}
                        {cell("details", item.details)}
                        {cell("picId", item.picName)}
                        {cell("note", item.note)}
                    </li>
                ))}
            </ul>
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
    choices: PicOptions | null;
}) {
    const t = useTranslations("Plans");
    const { run, pending, error } = useAction();
    const [title, setTitle] = useState(frame.title);
    const [open, setOpen] = useState(true);
    const body = useId();
    const saved = useRef(frame.title);
    const slots = timeSlots(frame.items);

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
                    {slots.map((rows, i) =>
                        choices ? (
                            <Slot
                                key={rows[0].id}
                                rows={rows}
                                first={i === 0}
                                last={i === slots.length - 1}
                                offset={frame.items.indexOf(rows[0])}
                                choices={choices}
                            />
                        ) : (
                            <ReadSlot key={rows[0].id} rows={rows} />
                        ),
                    )}
                </ul>
            </div>
            <ErrorText error={error} />
        </section>
    );
}
