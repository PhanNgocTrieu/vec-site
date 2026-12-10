"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CircleCheck, X } from "lucide-react";
import { RowActions } from "@/components/admin/RowActions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DropdownMenuItem,
    DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NATIVE_FIELD } from "@/components/ui/native-field";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Form fields of the style guide (010 US6): normal, hint, error, select, checkbox, switch. */
export function StyleGuideFields() {
    const t = useTranslations("StyleGuide.fields");
    return (
        <form
            noValidate
            onSubmit={(e) => e.preventDefault()}
            className="border-line bg-surface shadow-card rounded-card grid gap-5 border p-6 md:grid-cols-2"
        >
            <div className="flex flex-col gap-2">
                <Label htmlFor="sg-name">
                    {t("name")} <span aria-hidden="true">*</span>
                    <span className="sr-only">({t("required")})</span>
                </Label>
                <Input
                    id="sg-name"
                    required
                    placeholder={t("namePlaceholder")}
                    aria-describedby="sg-name-hint"
                />
                <p id="sg-name-hint" className="text-ink-muted text-sm">
                    {t("nameHint")}
                </p>
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="sg-email">{t("email")}</Label>
                <Input
                    id="sg-email"
                    type="email"
                    defaultValue="an@"
                    aria-invalid
                    aria-describedby="sg-email-error"
                />
                <p id="sg-email-error" className="text-destructive text-sm">
                    {t("emailError")}
                </p>
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="sg-group">{t("group")}</Label>
                <Select>
                    <SelectTrigger id="sg-group" className="w-full">
                        <SelectValue placeholder={t("groupPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="a">{t("groupA")}</SelectItem>
                        <SelectItem value="b">{t("groupB")}</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="sg-note">{t("note")}</Label>
                <textarea
                    id="sg-note"
                    rows={3}
                    className={`${NATIVE_FIELD} w-full py-2`}
                />
            </div>
            <div className="flex items-center gap-3">
                <Checkbox id="sg-agree" defaultChecked />
                <Label htmlFor="sg-agree">{t("agree")}</Label>
            </div>
            <div className="flex items-center gap-3">
                <Switch id="sg-notify" />
                <Label htmlFor="sg-notify">{t("notify")}</Label>
            </div>
        </form>
    );
}

export function StyleGuideRowActions({ label }: { label: string }) {
    const t = useTranslations("StyleGuide.table");
    return (
        <RowActions label={label}>
            <DropdownMenuItem>{t("open")}</DropdownMenuItem>
            <DropdownMenuItem>{t("edit")}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">
                {t("remove")}
            </DropdownMenuItem>
        </RowActions>
    );
}

/** A still copy of the toast (the real one hides itself and edits the address). */
export function StyleGuideToast({ message }: { message: string }) {
    const [shown, setShown] = useState(true);
    const t = useTranslations("Admin");
    if (!shown) return null;
    return (
        <div className="border-line bg-surface text-ink flex w-fit max-w-md items-center gap-3 rounded-lg border py-3 pr-2 pl-4 shadow-lg">
            <CircleCheck
                className="text-success-dot size-5 shrink-0"
                aria-hidden
            />
            <p className="font-medium">{message}</p>
            <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setShown(false)}
                aria-label={t("toastClose")}
            >
                <X aria-hidden />
            </Button>
        </div>
    );
}

export function StyleGuideTabs() {
    const t = useTranslations("StyleGuide.navigation");
    return (
        <Tabs
            defaultValue="info"
            className="border-line bg-surface shadow-card rounded-card border p-6"
        >
            <TabsList>
                <TabsTrigger value="info">{t("tabInfo")}</TabsTrigger>
                <TabsTrigger value="groups">{t("tabGroups")}</TabsTrigger>
                <TabsTrigger value="milestones">
                    {t("tabMilestones")}
                </TabsTrigger>
            </TabsList>
            <TabsContent value="info" className="pt-4">
                {t("tabInfoBody")}
            </TabsContent>
            <TabsContent value="groups" className="pt-4">
                {t("tabGroupsBody")}
            </TabsContent>
            <TabsContent value="milestones" className="pt-4">
                {t("tabMilestonesBody")}
            </TabsContent>
        </Tabs>
    );
}
