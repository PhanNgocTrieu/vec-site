import { getTranslations } from "next-intl/server";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { deletePerson } from "./actions";

/** Deletes a member after a confirmation (members.manage): the button on the profile. The list has its own menu. */
export async function DeletePerson({
    id,
    name,
    doneHref,
}: {
    id: string;
    name: string;
    doneHref: string;
}) {
    const t = await getTranslations("Members");
    return (
        <ConfirmDelete
            action={deletePerson.bind(null, id)}
            doneHref={doneHref}
            label={t("delete.label", { name })}
            buttonLabel={t("delete.button")}
            size="lg"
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
