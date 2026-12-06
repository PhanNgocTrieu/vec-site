import { Logo } from "@/components/brand/Logo";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileNav } from "./MobileNav";
import { PublicNav } from "./PublicNav";

export function PublicHeader() {
    return (
        <header className="border-b">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
                {/* Its accessible name is the church name (the mark itself is hidden). */}
                <Link href="/" className="rounded-md">
                    <Logo withName size={40} />
                </Link>
                <div className="hidden md:block">
                    <PublicNav layout="bar" />
                </div>
                <div className="flex items-center gap-1">
                    <LanguageSwitcher />
                    <MobileNav />
                </div>
            </div>
        </header>
    );
}
