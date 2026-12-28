"use client";

import {
    ArrowRight,
    CalendarClock,
    Copy,
    CopyPlus,
    Ellipsis,
    GripVertical,
    ImageIcon,
    MapPin,
    Pencil,
    Plus,
    Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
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
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { announcementSrc } from "@/lib/sermons/announcement-files";
import { cn } from "@/lib/utils";
import { AnnouncementForm } from "./AnnouncementForm";
import {
    copyAnnouncement,
    deleteAnnouncement,
    moveAnnouncement,
    type AnnouncementResult,
} from "./announcements/actions";

export type AnnouncementCard = {
    id: string;
    sunday: string;
    title: string;
    time: string;
    location: string;
    /** What it says; line breaks are kept. */
    content: string;
    /** The image file, when the card has one. */
    path: string | null;
};
/** A Sunday and how it is shown ("Sun 1/3"). */
export type BoardDay = { sunday: string; day: string };

type Done = "Saved" | "Copied" | "Moved" | "Deleted";
type Popup =
    | { kind: "add"; day: BoardDay }
    | { kind: "view" | "edit" | "delete"; card: AnnouncementCard };

const cardId = (id: string) => `announcement-${id}`;

/**
 * The announcements of a month as cards, one column per Sunday (spec decision 80). A click
 * on a card opens what it says. Who fills in the schedule adds, changes, copies, moves and
 * deletes cards from its menu; with a mouse, a card is also dragged to another Sunday.
 */
export function AnnouncementBoard({
    month,
    days,
    nextDay,
    cards,
    canManage,
}: {
    month: string;
    days: BoardDay[];
    /** The first Sunday of the next month: where the last week's cards go on. */
    nextDay: BoardDay;
    cards: AnnouncementCard[];
    canManage: boolean;
}) {
    const t = useTranslations("SermonSchedule.announcements");
    const router = useRouter();
    const [, startTransition] = useTransition();
    // The last popup stays drawn while it closes.
    const [popup, setPopup] = useState<Popup | null>(null);
    const [open, setOpen] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [dragged, setDragged] = useState<AnnouncementCard | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const [leaving, showLeaving] = useOptimistic<string | null>(null);
    // A moved card is on its new Sunday at once; a refusal brings it back.
    const [shown, showMove] = useOptimistic(
        cards,
        (all, move: { id: string; sunday: string }) =>
            all.map((c) =>
                c.id === move.id ? { ...c, sunday: move.sunday } : c,
            ),
    );

    const allDays = [...days, nextDay];
    const dayOf = (sunday: string) =>
        allDays.find((d) => d.sunday === sunday)?.day ?? "";
    const show = (next: Popup) => {
        setPopup(next);
        setOpen(true);
    };
    const done = (what: Done) =>
        router.push(`/admin/schedule?month=${month}&done=announcement${what}`, {
            scroll: false,
        });
    const run = (
        what: Done,
        action: () => Promise<AnnouncementResult>,
        optimistic?: () => void,
    ) => {
        setError(null);
        startTransition(async () => {
            optimistic?.();
            const res = await action().catch(
                () => ({ ok: false, error: "failed" }) as const,
            );
            if (res.ok) done(what);
            else setError(res.error);
        });
    };
    const move = (card: AnnouncementCard, sunday: string) =>
        run(
            "Moved",
            () => moveAnnouncement(card.id, sunday),
            () => showMove({ id: card.id, sunday }),
        );
    const copy = (card: AnnouncementCard, sunday: string) =>
        run("Copied", () => copyAnnouncement(card.id, sunday));

    const menu = (card: AnnouncementCard) => {
        const others = allDays.filter((d) => d.sunday !== card.sunday);
        const next = allDays[
            allDays.findIndex((d) => d.sunday === card.sunday) + 1
        ] as BoardDay | undefined;
        const targets = (pick: (sunday: string) => void) => (
            <DropdownMenuSubContent>
                {others.map((d) => (
                    <DropdownMenuItem
                        key={d.sunday}
                        onSelect={() => pick(d.sunday)}
                    >
                        {d.day}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuSubContent>
        );
        return (
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("actions", { title: card.title })}
                    >
                        <Ellipsis aria-hidden />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem
                        onSelect={() => show({ kind: "edit", card })}
                    >
                        <Pencil aria-hidden />
                        {t("edit")}
                    </DropdownMenuItem>
                    {next && (
                        <DropdownMenuItem
                            onSelect={() => copy(card, next.sunday)}
                        >
                            <CopyPlus aria-hidden />
                            {t("copyNext")}
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                            <Copy aria-hidden />
                            {t("copyTo")}
                        </DropdownMenuSubTrigger>
                        {targets((sunday) => copy(card, sunday))}
                    </DropdownMenuSub>
                    <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                            <ArrowRight aria-hidden />
                            {t("moveTo")}
                        </DropdownMenuSubTrigger>
                        {targets((sunday) => move(card, sunday))}
                    </DropdownMenuSub>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => show({ kind: "delete", card })}
                    >
                        <Trash2 aria-hidden />
                        {t("delete.button")}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        );
    };

    const viewed = popup?.kind === "view" ? popup.card : null;

    return (
        <div className="border-line border-t">
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg m-3 rounded-md p-3 text-sm"
                >
                    {t(`errors.${error}`)}
                </p>
            )}
            <div
                className={cn(
                    "divide-line grid divide-y lg:divide-x lg:divide-y-0",
                    days.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4",
                )}
            >
                {days.map((d) => (
                    <section
                        key={d.sunday}
                        aria-labelledby={`announcements-${d.sunday}`}
                        data-announcement-day={d.sunday}
                        onDragOver={(e) => {
                            if (!dragged || dragged.sunday === d.sunday) return;
                            // Says that a card may be dropped here.
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            setOver(d.sunday);
                        }}
                        onDragLeave={(e) => {
                            if (
                                !e.currentTarget.contains(
                                    e.relatedTarget as Node | null,
                                )
                            )
                                setOver(null);
                        }}
                        onDrop={(e) => {
                            e.preventDefault();
                            setOver(null);
                            setDragged(null);
                            if (dragged && dragged.sunday !== d.sunday)
                                move(dragged, d.sunday);
                        }}
                        className={cn(
                            "flex min-w-0 flex-col gap-3 p-3 transition-colors lg:min-h-48",
                            over === d.sunday && "bg-gold-soft",
                        )}
                    >
                        <div className="flex min-h-9 items-center justify-between gap-2">
                            <h3
                                id={`announcements-${d.sunday}`}
                                className="text-heading tabular font-sans font-semibold"
                            >
                                {d.day}
                            </h3>
                            {canManage && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    aria-label={t("onDay", {
                                        action: t("add"),
                                        day: d.day,
                                    })}
                                    title={t("add")}
                                    onClick={() =>
                                        show({ kind: "add", day: d })
                                    }
                                >
                                    <Plus aria-hidden />
                                </Button>
                            )}
                        </div>
                        <ul className="flex flex-col gap-2">
                            {shown
                                .filter((c) => c.sunday === d.sunday)
                                .map((card) => (
                                    <li
                                        key={card.id}
                                        data-row
                                        data-announcement
                                        draggable={canManage}
                                        onDragStart={(e) => {
                                            // Firefox drags only with some data.
                                            e.dataTransfer.setData(
                                                "text/plain",
                                                card.title,
                                            );
                                            e.dataTransfer.effectAllowed =
                                                "move";
                                            setDragged(card);
                                        }}
                                        onDragEnd={() => {
                                            setDragged(null);
                                            setOver(null);
                                        }}
                                        className={cn(
                                            "border-line bg-surface hover:border-navy flex items-center rounded-lg border transition-colors",
                                            canManage && "cursor-grab",
                                            dragged?.id === card.id &&
                                                "opacity-50",
                                        )}
                                    >
                                        {leaving === card.id && (
                                            <span hidden data-leaving />
                                        )}
                                        {canManage && (
                                            <GripVertical
                                                aria-hidden
                                                className="text-ink-muted ml-1 hidden size-4 shrink-0 lg:block"
                                            />
                                        )}
                                        <button
                                            id={cardId(card.id)}
                                            type="button"
                                            onClick={() =>
                                                show({ kind: "view", card })
                                            }
                                            className="focus-visible:ring-ring flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-left outline-none focus-visible:ring-2 lg:px-2"
                                        >
                                            <span className="text-heading line-clamp-4 min-w-0 flex-1 text-sm font-medium break-words">
                                                {card.title}
                                            </span>
                                            {card.path && (
                                                <ImageIcon
                                                    aria-hidden
                                                    className="text-ink-muted size-4 shrink-0"
                                                />
                                            )}
                                        </button>
                                        {canManage && (
                                            <div className="shrink-0 pr-1">
                                                {menu(card)}
                                            </div>
                                        )}
                                    </li>
                                ))}
                        </ul>
                    </section>
                ))}
            </div>

            <Dialog
                open={open && popup !== null && popup.kind !== "delete"}
                onOpenChange={(next) => {
                    if (!sending) setOpen(next);
                }}
            >
                {popup && popup.kind !== "delete" && (
                    <DialogContent
                        closeLabel={t("close")}
                        aria-describedby={undefined}
                        className={cn(
                            (viewed?.path || viewed?.content) && "max-w-2xl",
                        )}
                        onCloseAutoFocus={(e) => {
                            // Opened from code, not from a trigger: back to the card.
                            if (popup.kind === "add") return;
                            e.preventDefault();
                            document
                                .getElementById(cardId(popup.card.id))
                                ?.focus();
                        }}
                    >
                        {popup.kind === "view" ? (
                            <>
                                <DialogHeader>
                                    <DialogTitle className="break-words">
                                        {popup.card.title}
                                    </DialogTitle>
                                </DialogHeader>
                                {(popup.card.time || popup.card.location) && (
                                    <dl className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2">
                                        {(
                                            [
                                                ["time", CalendarClock],
                                                ["location", MapPin],
                                            ] as const
                                        ).map(
                                            ([name, Icon]) =>
                                                popup.card[name] && (
                                                    <div
                                                        key={name}
                                                        className="contents"
                                                    >
                                                        <dt className="text-ink-muted flex items-center gap-2 text-sm leading-6">
                                                            <Icon
                                                                aria-hidden
                                                                className="size-4"
                                                            />
                                                            {t(`view.${name}`)}
                                                        </dt>
                                                        <dd className="min-w-0 break-words">
                                                            {popup.card[name]}
                                                        </dd>
                                                    </div>
                                                ),
                                        )}
                                    </dl>
                                )}
                                {popup.card.content && (
                                    <p className="text-ink break-words whitespace-pre-line">
                                        {popup.card.content}
                                    </p>
                                )}
                                {popup.card.path && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={announcementSrc(
                                            popup.card.id,
                                            popup.card.path,
                                        )}
                                        alt={popup.card.title}
                                        className="mx-auto max-h-[60dvh] max-w-full rounded-lg object-contain"
                                    />
                                )}
                                {canManage && (
                                    <DialogFooter>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() =>
                                                setPopup({
                                                    kind: "edit",
                                                    card: popup.card,
                                                })
                                            }
                                        >
                                            <Pencil aria-hidden />
                                            {t("edit")}
                                        </Button>
                                    </DialogFooter>
                                )}
                            </>
                        ) : (
                            <AnnouncementForm
                                sunday={
                                    popup.kind === "add"
                                        ? popup.day.sunday
                                        : popup.card.sunday
                                }
                                day={
                                    popup.kind === "add"
                                        ? popup.day.day
                                        : dayOf(popup.card.sunday)
                                }
                                card={
                                    popup.kind === "edit"
                                        ? popup.card
                                        : undefined
                                }
                                onSending={setSending}
                                onSaved={() => {
                                    setOpen(false);
                                    done("Saved");
                                }}
                            />
                        )}
                    </DialogContent>
                )}
            </Dialog>
            <AlertDialog
                open={open && popup?.kind === "delete"}
                onOpenChange={setOpen}
            >
                {popup?.kind === "delete" && (
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t("delete.title", { title: popup.card.title })}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t("delete.text", {
                                    day: dayOf(popup.card.sunday),
                                })}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                            <AlertDialogAction
                                variant="destructive"
                                onClick={() =>
                                    run(
                                        "Deleted",
                                        () => deleteAnnouncement(popup.card.id),
                                        () => showLeaving(popup.card.id),
                                    )
                                }
                            >
                                {t("delete.button")}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                )}
            </AlertDialog>
        </div>
    );
}
