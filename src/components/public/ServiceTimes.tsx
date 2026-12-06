import { getFormatter, getTranslations } from "next-intl/server";
import { church } from "@/content/church";
import { serviceDate, sortServices } from "@/lib/service-times";

/**
 * The regular services from src/content/church.ts, in the page's language and Vietnam time
 * (002 T004). One source for the home page, the visit page and the footer.
 * `compact`: weekday and time only. `full`: also the service name and its language.
 */
export async function ServiceTimes({
    variant,
}: {
    variant: "compact" | "full";
}) {
    const t = await getTranslations("Visit");
    const format = await getFormatter();
    const services = sortServices(church.serviceTimes);

    if (services.length === 0) {
        return <p>{t("servicesSoon")}</p>;
    }

    return (
        <ul className={variant === "full" ? "flex flex-col gap-3" : ""}>
            {services.map((s) => {
                const options = {
                    weekday: "long",
                    hour: "numeric",
                    minute: "2-digit",
                } as const;
                const when = s.endTime
                    ? format.dateTimeRange(
                          serviceDate(s),
                          serviceDate({ weekday: s.weekday, time: s.endTime }),
                          options,
                      )
                    : format.dateTime(serviceDate(s), options);
                return (
                    <li key={s.id} data-service={s.id}>
                        {variant === "full" ? (
                            <>
                                <span className="text-brand-navy block font-medium">
                                    {t(`services.${s.id}`)}
                                </span>
                                <span className="block">{when}</span>
                                <span className="text-muted-foreground block text-sm">
                                    {t(`serviceLanguage.${s.language}`)}
                                </span>
                            </>
                        ) : (
                            when
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
