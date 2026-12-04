import { Logo } from "@/components/brand/Logo";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function PublicHeader() {
    return (
        <header className="border-b">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-3">
                {/* Its accessible name is the church name (the mark itself is hidden). */}
                <Link href="/" className="rounded-md">
                    <Logo withName size={40} />
                </Link>
                <LanguageSwitcher />
            </div>
        </header>
    );
}
