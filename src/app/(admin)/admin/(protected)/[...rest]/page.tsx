import { notFound } from "next/navigation";

// Always a 404, so there is no instant shell to validate (see the admin layout).
export const instant = false;

// Any unknown address under /admin renders the admin not-found page inside the admin
// shell. The protected layout still sends signed-out visitors to the login page.
export default function AdminCatchAll() {
    notFound();
}
