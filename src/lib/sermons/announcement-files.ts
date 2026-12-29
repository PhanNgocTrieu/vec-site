// Announcement images of the Schedule (spec 3.2, decision 79) in the private
// "announcements" bucket. Pure rules shared by the page and the server.

export const ANNOUNCEMENTS_BUCKET = "announcements";
/** What the bucket takes, after the browser has shrunk the image. */
export const MAX_ANNOUNCEMENT_BYTES = 5 * 1024 * 1024;
/** Longest side after shrinking: sharp on a big screen, still small to send. */
export const ANNOUNCEMENT_MAX_SIDE = 2000;

/** "<uuid>.jpg", the shape the table accepts. */
export const ANNOUNCEMENT_PATH =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;

/**
 * Where the page loads a card's image from (who may see the schedule). The file is part of
 * the address: a replaced image is a new address, so the browser may keep each one.
 */
export const announcementSrc = (id: string, path: string) =>
    `/admin/schedule/announcements/${id}?v=${path.slice(0, 8)}`;
