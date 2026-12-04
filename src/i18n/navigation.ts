import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/** Locale-aware Link, usePathname and getPathname for the public site (English without prefix). */
export const { Link, usePathname, getPathname } = createNavigation(routing);
