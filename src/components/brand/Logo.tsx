import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type LogoProps = {
    /** "light": for light backgrounds (navy dots). "dark": for dark backgrounds (white dots). */
    tone?: "light" | "dark";
    /** Show the church name next to the mark. */
    withName?: boolean;
    /** With withName: show the short name (VEC); screen readers still read the full name. */
    short?: boolean;
    /** Height of the mark, in CSS pixels. */
    size?: number;
    className?: string;
};

/** Logo option B, "Multiplying Cross": a cross of circles multiplying outward. */
export function Logo({
    tone = "light",
    withName = false,
    short = false,
    size = 40,
    className,
}: LogoProps) {
    const t = useTranslations("Brand");
    const dots = tone === "dark" ? "var(--brand-on-dark)" : "var(--brand-navy)";

    return (
        <span className={cn("inline-flex items-center gap-2", className)}>
            <svg
                viewBox="0 0 120 120"
                width={size}
                height={size}
                role="img"
                aria-label={t("name")}
                aria-hidden={withName ? true : undefined}
                focusable="false"
            >
                <circle cx="60" cy="52" r="14" fill="var(--brand-gold)" />
                <g fill={dots}>
                    <circle cx="60" cy="26" r="9" />
                    <circle cx="60" cy="8" r="6" />
                    <circle cx="34" cy="52" r="9" />
                    <circle cx="15" cy="52" r="6" />
                    <circle cx="86" cy="52" r="9" />
                    <circle cx="105" cy="52" r="6" />
                    <circle cx="60" cy="78" r="9" />
                    <circle cx="60" cy="97" r="6" />
                    <circle cx="60" cy="113" r="4.5" />
                </g>
            </svg>
            {withName && (
                <span
                    className={cn(
                        "font-heading text-lg leading-tight font-semibold",
                        tone === "dark"
                            ? "text-brand-on-dark"
                            : "text-brand-navy",
                    )}
                >
                    {short ? (
                        <>
                            <span aria-hidden="true">{t("shortName")}</span>
                            <span className="sr-only">{t("name")}</span>
                        </>
                    ) : (
                        t("name")
                    )}
                </span>
            )}
        </span>
    );
}
