"use client";

import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { announcementSrc } from "@/lib/sermons/announcement-files";
import { deleteAnnouncement } from "./announcements/actions";

export type AnnouncementDay = {
    sunday: string;
    /** The Sunday as shown ("Sun 1/3"). */
    day: string;
    ids: string[];
};

const thumbId = (id: string) => `announcement-${id}`;

/**
 * The announcement images of a month, by Sunday. A click opens an image large, with the
 * others of the month before and after it (buttons or arrow keys).
 */
export function AnnouncementGallery({
    days,
    month,
    canManage,
}: {
    days: AnnouncementDay[];
    month: string;
    canManage: boolean;
}) {
    const t = useTranslations("SermonSchedule.announcements");
    const images = days.flatMap(({ day, ids }) =>
        ids.map((id, i) => ({ id, name: t("image", { number: i + 1, day }) })),
    );
    // The last image opened stays drawn while the window closes.
    const [shown, setShown] = useState<{ id: string; open: boolean }>();
    const at = images.findIndex((image) => image.id === shown?.id);
    const current = images[at];
    const go = (by: number) => {
        const next = images[at + by];
        if (next) setShown({ id: next.id, open: true });
    };

    return (
        <div className="divide-line border-line divide-y border-t">
            {days.map(({ sunday, day, ids }) => (
                <section
                    key={sunday}
                    aria-labelledby={`announcements-${sunday}`}
                    data-announcement-day={sunday}
                    className="flex flex-col gap-3 p-4 md:px-6"
                >
                    <h3
                        id={`announcements-${sunday}`}
                        className="text-heading tabular font-semibold"
                    >
                        {day}
                    </h3>
                    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                        {ids.map((id) => {
                            const name =
                                images.find((image) => image.id === id)?.name ??
                                "";
                            return (
                                <li
                                    key={id}
                                    data-row
                                    data-announcement
                                    className="relative"
                                >
                                    <button
                                        id={thumbId(id)}
                                        type="button"
                                        onClick={() =>
                                            setShown({ id, open: true })
                                        }
                                        className="border-line bg-surface-muted hover:border-navy focus-visible:ring-ring block aspect-[4/3] w-full overflow-hidden rounded-lg border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                                    >
                                        {/* A private image from our own route: next/image would add nothing. */}
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={announcementSrc(id)}
                                            alt={name}
                                            loading="lazy"
                                            decoding="async"
                                            className="size-full object-contain"
                                        />
                                    </button>
                                    {canManage && (
                                        <div className="bg-surface border-line absolute top-2 right-2 rounded-md border">
                                            <ConfirmDelete
                                                action={deleteAnnouncement.bind(
                                                    null,
                                                    id,
                                                )}
                                                doneHref={`/admin/schedule?month=${month}&done=announcementDeleted`}
                                                label={t("delete.label", {
                                                    name,
                                                })}
                                                buttonLabel={
                                                    <Trash2 aria-hidden />
                                                }
                                                title={t("delete.title")}
                                                text={t("delete.text", {
                                                    name,
                                                })}
                                                confirm={t("delete.confirm")}
                                                cancel={t("delete.cancel")}
                                                errors={{
                                                    notFound:
                                                        t("errors.notFound"),
                                                    failed: t("errors.failed"),
                                                }}
                                            />
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
            <Dialog
                open={Boolean(shown?.open && current)}
                onOpenChange={() => setShown((s) => s && { ...s, open: false })}
            >
                {current && (
                    <DialogContent
                        closeLabel={t("close")}
                        aria-describedby={undefined}
                        className="max-w-5xl"
                        onKeyDown={(e) => {
                            if (e.key === "ArrowLeft") go(-1);
                            if (e.key === "ArrowRight") go(1);
                        }}
                        onCloseAutoFocus={(e) => {
                            e.preventDefault();
                            document
                                .getElementById(thumbId(current.id))
                                ?.focus();
                        }}
                    >
                        <DialogTitle className="pr-10">
                            {current.name}
                        </DialogTitle>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            key={current.id}
                            src={announcementSrc(current.id)}
                            alt={current.name}
                            className="mx-auto max-h-[70dvh] max-w-full rounded-lg object-contain"
                        />
                        {images.length > 1 && (
                            <div className="flex items-center justify-center gap-4">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label={t("previous")}
                                    aria-disabled={at === 0}
                                    className="aria-disabled:opacity-50"
                                    onClick={() => go(-1)}
                                >
                                    <ChevronLeft aria-hidden />
                                </Button>
                                <span className="text-ink-muted tabular text-sm">
                                    {at + 1} / {images.length}
                                </span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label={t("next")}
                                    aria-disabled={at === images.length - 1}
                                    className="aria-disabled:opacity-50"
                                    onClick={() => go(1)}
                                >
                                    <ChevronRight aria-hidden />
                                </Button>
                            </div>
                        )}
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
