import { Logo } from "@/components/brand/Logo";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileNav } from "./MobileNav";
import { PublicNav } from "./PublicNav";

export function PublicHeader() {
    return (
        <header className="border-b">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
                {/* Shows "VEC"; its accessible name is still the full church name. */}
                <Link href="/" className="rounded-md">
                    <Logo withName short size={40} />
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
