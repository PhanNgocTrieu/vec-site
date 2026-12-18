import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { fakeUsers } from "../../fake-data/fixtures/users";
import { signedInClient } from "./helpers/supabase-session";

// The private finance-files bucket through the real Storage
// API, as the app's helpers use it (src/lib/finance/file-storage.ts): upload with the
// user's own session, open through a short-lived signed URL. Files go to random folders
// that no transaction uses and are removed with the secret key afterwards (nobody else
// may delete a finance file).
const BUCKET = "finance-files";
const pdf = new TextEncoder().encode(
    "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n",
);

test.describe("finance files (Storage)", () => {
    const paths: string[] = [];
    const newPath = (ext = "pdf") => {
        const path = `transactions/${randomUUID()}/${randomUUID()}.${ext}`;
        paths.push(path);
        return path;
    };

    test.afterAll(async () => {
        if (paths.length === 0) return;
        const secretKey = process.env.SUPABASE_SECRET_KEY!;
        await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}`, {
            method: "DELETE",
            headers: {
                apikey: secretKey,
                Authorization: `Bearer ${secretKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ prefixes: paths }),
        });
    });

    test("a Core Team member uploads a receipt and a lead opens it through a signed URL", async () => {
        const path = newPath();
        const { supabase: recorder } = await signedInClient(fakeUsers.deacon);
        const upload = await recorder.storage
            .from(BUCKET)
            .upload(path, pdf, { contentType: "application/pdf" });
        expect(upload.error).toBeNull();

        // The same path cannot be replaced (no upsert, no update policy).
        const again = await recorder.storage.from(BUCKET).upload(path, pdf, {
            contentType: "application/pdf",
            upsert: true,
        });
        expect(again.error).not.toBeNull();

        const { supabase: lead } = await signedInClient(fakeUsers.leader);
        const signed = await lead.storage
            .from(BUCKET)
            .createSignedUrl(path, 60);
        expect(signed.error).toBeNull();
        const res = await fetch(signed.data!.signedUrl);
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("application/pdf");
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(pdf);

        // The bucket is private: no public link works.
        const publicUrl = lead.storage.from(BUCKET).getPublicUrl(path)
            .data.publicUrl;
        expect((await fetch(publicUrl)).ok).toBe(false);
    });

    test("people without finance.record add no transaction file", async () => {
        const { supabase: leader } = await signedInClient(fakeUsers.leader);
        const upload = await leader.storage
            .from(BUCKET)
            .upload(newPath(), pdf, { contentType: "application/pdf" });
        // prepareTransactionUpload() reads a refusal like this as "denied".
        expect(upload.error).toMatchObject({ statusCode: "403" });
    });

    test("the bucket refuses other file types and files over 10 MB", async () => {
        const { supabase: recorder } = await signedInClient(fakeUsers.deacon);
        const text = await recorder.storage
            .from(BUCKET)
            .upload(newPath(), new TextEncoder().encode("hello"), {
                contentType: "text/plain",
            });
        expect(text.error).not.toBeNull();

        const big = new Uint8Array(10 * 1024 * 1024 + 1);
        big.set(pdf);
        const tooLarge = await recorder.storage
            .from(BUCKET)
            .upload(newPath(), big, { contentType: "application/pdf" });
        expect(tooLarge.error).not.toBeNull();
    });
});
