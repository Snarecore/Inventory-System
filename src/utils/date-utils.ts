import moment from "moment";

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
