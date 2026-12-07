import { test as setup } from "@playwright/test";
import { readSupabaseLocal } from "../../scripts/supabase-local.mts";
import { queryLocal } from "./helpers/db";

// Runs once before the desktop and mobile projects (002 T009): empties the contact form's
// rate-limit counter on Supabase local, so repeated local runs do not hit the site-wide
// limit of 50 a day. Never touches anything but Supabase local.
setup("reset the contact rate limit", () => {
    setup.skip(!readSupabaseLocal(), "Supabase local is not running");
    queryLocal(
        "with deleted as (delete from public.contact_rate_limit returning 1) select count(*) from deleted",
    );
});
