/**
 * The responsibility only a System admin gives, takes away or edits the holders of
 * (permission users.manage_admins). A sub-admin manages every other user. The database
 * enforces it (migration sub_admin); the pages use this to show only what is allowed.
 */
export const SYSTEM_ADMIN = "system_admin";
