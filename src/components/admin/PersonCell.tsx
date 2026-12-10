import Link from "next/link";
import { InitialsAvatar } from "@/components/ui/initials-avatar";

/**
 * The first column of a list of people (specs/ui-system/components.md, "Cột nhận diện"):
 * initials avatar, name in bold (a link when `href` is given) and a muted second line.
 * Long names wrap instead of widening the table.
 */
export function PersonCell({
    id,
    name,
    sub,
    href,
}: {
    id: string;
    name: string;
    sub?: React.ReactNode;
    href?: string;
}) {
    return (
        <span className="flex min-w-0 items-center gap-3">
            <InitialsAvatar id={id} name={name} size="lg" />
            <span className="flex min-w-0 flex-col">
                {href ? (
                    <Link
                        href={href}
                        className="text-ink font-semibold break-words hover:underline"
                    >
                        {name}
                    </Link>
                ) : (
                    <span className="text-ink font-semibold break-words">
                        {name}
                    </span>
                )}
                {sub && (
                    <span className="text-ink-muted text-sm break-words">
                        {sub}
                    </span>
                )}
            </span>
        </span>
    );
}
