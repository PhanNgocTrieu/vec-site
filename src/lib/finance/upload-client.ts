import { uploadToSignedLink } from "@/lib/storage/upload-client";
import { FINANCE_FILE_MIME, FINANCE_FILES_BUCKET } from "./files";

type Result<T = undefined> =
    | ({ ok: true } & (T extends undefined ? object : { value: T }))
    | { ok: false; error: string };

/**
 * Browser side of a finance file (receipt or quote): asks the server for a signed link,
 * uploads the file straight to Storage, then lets the server check and link it. Returns
 * the first refusal, as a key of Finance.errors.
 */
export async function sendFinanceFile(
    file: File,
    prepare: (
        size: number,
        mime: string,
    ) => Promise<Result<{ path: string; token: string }>>,
    attach: (path: string) => Promise<Result>,
): Promise<Result> {
    const mime = file.type || mimeFromName(file.name);
    const link = await prepare(file.size, mime);
    if (!link.ok) return link;
    const uploaded = await uploadToSignedLink(
        FINANCE_FILES_BUCKET,
        link.value,
        file,
        mime,
    );
    if (!uploaded) return { ok: false, error: "failed" };
    return attach(link.value.path);
}

/** Some browsers report no type for a file: guess it from the name (the server checks the bytes). */
function mimeFromName(name: string): string {
    const ext = name.toLowerCase().split(".").pop();
    if (ext === "pdf") return FINANCE_FILE_MIME.pdf;
    if (ext === "png") return FINANCE_FILE_MIME.png;
    if (ext === "jpg" || ext === "jpeg") return FINANCE_FILE_MIME.jpg;
    return "";
}
