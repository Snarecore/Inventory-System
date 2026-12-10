import moment, { type MomentInput } from "moment";

type DateInput = string | Date;

const toMoment = (date: DateInput) => moment(date);

export const formatDate = (date: DateInput): string => {
    return toMoment(date).format("MM/DD/YYYY");
};

export const formatLongDate = (date: DateInput): string => {
    return toMoment(date).format("MMMM DD, YYYY");
};

export const formatTime = (date: DateInput): string => {
    return toMoment(date).format("hh:mm A");
};

export const formatDateTime = (date: DateInput): string => {
    return toMoment(date).format("MMM DD, YYYY • hh:mm A");
};
/**
 * Formats any date into strict API requirement format (DD-MM-YYYY).
 * Empty / "ALL" / unparseable input returns `defaultDate`.
 */
export const formatLedgerDate = (dateStr?: string, defaultDate: string = ""): string => {
    if (!dateStr || dateStr.trim() === "" || dateStr === "ALL") return defaultDate;
    const trimmed = dateStr.trim();
    // Already in DD-MM-YYYY
    if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
    // In ISO YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        const [y, m, d] = trimmed.split("-");
        return `${d}-${m}-${y}`;
    }
    const m = moment(trimmed);
    if (m.isValid()) return m.format("DD-MM-YYYY");
    return defaultDate;
};

/**
 * Converts ISO "YYYY-MM-DD" to backend API format "DD-MM-YYYY".
 * Input without "-" returns "", other non 3-part input is returned unchanged.
 */
export const toApiDate = (isoDate?: string): string => {
    if (!isoDate || !isoDate.includes("-")) return "";
    const parts = isoDate.split("-");
    if (parts.length === 3) {
        const [year, month, day] = parts;
        return `${day}-${month}-${year}`;
    }
    return isoDate;
};

export function createDateFilter(
    preset: string,
    customStartDate?: string,
    customEndDate?: string,
): (date: MomentInput) => boolean {
    if (!preset || preset === "all") return () => true;

    const dateFormat = "YYYY-MM-DD";
    let start = customStartDate;
    let end = customEndDate;

    if (!start && !end) {
        const today = moment();

        switch (preset) {
            case "today":
                start = end = today.format(dateFormat);
                break;
            case "tomorrow":
                start = end = today.add(1, "day").format(dateFormat);
                break;
            case "yesterday":
                start = end = today.subtract(1, "day").format(dateFormat);
                break;
            case "this_week":
            case "thisWeek":
            case "last7days":
                // The legacy last7days preset uses the current calendar week.
                start = today.clone().startOf("week").format(dateFormat);
                end = today.endOf("week").format(dateFormat);
                break;
            case "this_month":
            case "thisMonth":
                start = today.clone().startOf("month").format(dateFormat);
                end = today.endOf("month").format(dateFormat);
                break;
            case "last_month":
            case "lastMonth": {
                const lastMonth = today.subtract(1, "month");
                start = lastMonth.clone().startOf("month").format(dateFormat);
                end = lastMonth.endOf("month").format(dateFormat);
                break;
            }
            case "30_days":
            case "last_30_days":
            case "last30days":
                start = today.clone().subtract(30, "days").format(dateFormat);
                end = today.format(dateFormat);
                break;
            case "this_year":
            case "thisYear":
                start = today.clone().startOf("year").format(dateFormat);
                end = today.endOf("year").format(dateFormat);
                break;
        }
    }

    return (date) => {
        if (!date) return false;
        const parsed = moment(date);
        if (!parsed.isValid()) return false;

        const day = parsed.format(dateFormat);
        return (!start || day >= start) && (!end || day <= end);
    };
}
