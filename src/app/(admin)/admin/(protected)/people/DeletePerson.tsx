import { getTranslations } from "next-intl/server";
import { Trash2 } from "lucide-react";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { deletePerson } from "./actions";

/** Deletes a member after a confirmation (members.manage): an icon in the list, a button on the profile. */
export async function DeletePerson({
    id,
    name,
    doneHref,
    icon = false,
}: {
    id: string;
    name: string;
    doneHref: string;
    icon?: boolean;
}) {
    const t = await getTranslations("Members");
    return (
        <ConfirmDelete
            action={deletePerson.bind(null, id)}
            doneHref={doneHref}
            label={t("delete.label", { name })}
            buttonLabel={icon ? <Trash2 aria-hidden /> : t("delete.button")}
            size={icon ? "sm" : "lg"}
            title={t("delete.title", { name })}
            text={t("delete.text")}
            confirm={t("delete.button")}
            cancel={t("delete.cancel")}
            errors={{
                hasAccount: t("delete.hasAccount"),
                notFound: t("errors.notFound"),
                failed: t("errors.failed"),
            }}
        />
    );
}
