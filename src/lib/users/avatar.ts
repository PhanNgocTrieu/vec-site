/**
 * Photos of admin users (spec 3.7): one small square JPEG per user, at
 * `avatars/<profile id>/<uuid>.jpg` (the bucket and the profiles.avatar_path check only
 * accept that shape). A new photo is a new file, so its address never serves stale bytes.
 */
export const AVATAR_BUCKET = "avatars";
/** Side of the square the browser shrinks the photo to, in pixels. */
export const AVATAR_SIZE = 256;
/** Upper bound on what the server accepts; a 256 px JPEG is far smaller. */
export const AVATAR_MAX_BYTES = 1024 * 1024;

/** Where the page loads a photo from: the route checks admin access, then streams it. */
export function avatarSrc(path: string | null | undefined): string | undefined {
    return path ? `/admin/avatar/${path}` : undefined;
}
