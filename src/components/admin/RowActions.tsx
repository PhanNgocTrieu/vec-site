"use client";

import { EllipsisVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The ⋮ button at the end of a table row (specs/ui-system/components.md, "Bảng"): opens a
 * menu of the row's actions, passed as `DropdownMenuItem` children. `label` names the row
 * for screen readers ("Actions for An Nguyễn").
 */
export function RowActions({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={label}>
                    <EllipsisVertical aria-hidden />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">{children}</DropdownMenuContent>
        </DropdownMenu>
    );
}
