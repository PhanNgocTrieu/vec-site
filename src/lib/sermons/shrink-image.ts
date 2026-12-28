import { ANNOUNCEMENT_MAX_SIDE } from "./announcement-files";

/**
 * Shrinks an image to a JPEG in the browser: photos and posters of several MB send and
 * show quickly, and the place a photo was taken is not kept. Null when the browser
 * cannot read the file.
 */
export async function shrinkImage(file: File): Promise<Blob | null> {
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(
            1,
            ANNOUNCEMENT_MAX_SIDE / Math.max(bitmap.width, bitmap.height),
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) return null;
        // JPEG has no transparency: see-through parts become white, not black.
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        return await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.88),
        );
    } catch {
        return null;
    }
}
