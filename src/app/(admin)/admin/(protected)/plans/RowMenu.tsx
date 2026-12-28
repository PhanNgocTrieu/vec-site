"use client";

import {
    ArrowDown,
    ArrowUp,
    CornerDownRight,
    Ellipsis,
    Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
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
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    addProgramItemInSlot,
    deleteProgramItem,
    moveProgramItem,
} from "./actions";
import { ErrorText, useAction } from "./useAction";

/** What can move: null when there is nowhere to go. */
export type Moves = {
    /** The whole row (time slot) of the line. */
    row: { up: boolean; down: boolean };
    /** The line inside its row; null when the row has no subrow. */
    subrow: { up: boolean; down: boolean } | null;
};

/** The "…" at the end of a line of a program frame: everything that is not typing. */
export function RowMenu({
    itemId,
    name,
    moves,
}: {
    itemId: string;
    name: string;
    moves: Moves;
}) {
    const t = useTranslations("Plans");
    const { run, pending, error } = useAction();
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const remove = () => {
        setDeleting(true);
        run(
            () => deleteProgramItem(itemId),
            () => setDeleting(false),
        );
    };
    const move = (label: string, can: boolean, up: boolean, slot: boolean) => (
        <DropdownMenuItem
            disabled={!can}
            onSelect={() => run(() => moveProgramItem(itemId, up, slot))}
        >
            {up ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
            {label}
        </DropdownMenuItem>
    );
    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("frame.actions", { title: name })}
                        pending={pending}
                    >
                        <Ellipsis aria-hidden />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                    {move(t("frame.rowUp"), moves.row.up, true, true)}
                    {move(t("frame.rowDown"), moves.row.down, false, true)}
                    {moves.subrow && (
                        <>
                            {move(
                                t("frame.subrowUp"),
                                moves.subrow.up,
                                true,
                                false,
                            )}
                            {move(
                                t("frame.subrowDown"),
                                moves.subrow.down,
                                false,
                                false,
                            )}
                        </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        onSelect={() => run(() => addProgramItemInSlot(itemId))}
                    >
                        <CornerDownRight aria-hidden />
                        {t("frame.addSubrow")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setConfirming(true)}
                    >
                        <Trash2 aria-hidden />
                        {t("delete")}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <AlertDialog open={confirming} onOpenChange={setConfirming}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t("frame.deleteTitle", { title: name })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t("frame.deleteText")}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={remove}
                        >
                            {t("delete")}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {deleting && <span hidden data-leaving />}
            <ErrorText error={error} />
        </>
    );
}
