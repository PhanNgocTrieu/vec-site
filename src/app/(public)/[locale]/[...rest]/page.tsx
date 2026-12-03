import { notFound } from "next/navigation";

// Always a 404, so there is no instant shell to validate.
export const instant = false;

// Any unknown path under a locale (including `/fr`, which is read as an English path)
// renders the localized not-found page with a 404 status.
export default function CatchAll() {
    notFound();
}
