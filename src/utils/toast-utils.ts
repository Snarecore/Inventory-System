import toast from "react-hot-toast";
import i18n from "@/i18n";

/** Values interpolated into a toast message, e.g. `{ name: "Cap" }` for `"{{name}}" removed`. */
export type ToastValues = Record<string, string | number>;

/**
 * Shows every toast in the active site language. The English message is the translation key
 * (looked up in locales/bn.json when Bangla is active); `{{placeholders}}` are filled from
 * `values`. Messages without a translation, such as text from the API, are shown unchanged.
 * Key / namespace separators are off because messages contain "." and ":".
 */
export const translateToast = (message: string, values?: ToastValues): string =>
    String(
        i18n.t(message, {
            ...values,
            defaultValue: message,
            keySeparator: false,
            nsSeparator: false,
        })
    );

export const showToast = (type: "success" | "error" | "loading", message: string, values?: ToastValues) => {
    const text = translateToast(message, values);
    switch (type) {
        case "success":
            toast.success(text);
            break;
        case "error":
            toast.error(text);
            break;
        case "loading":
            toast.loading(text);
            break;
        default:
            toast(text);
    }
};

export const showSuccessToast = (message?: string, values?: ToastValues) => {
    if (!message) return;
    const text = translateToast(message, values);
    toast.success(text, { id: text });
};

export const showErrorToast = (message?: string, values?: ToastValues) => {
    if (!message) return;
    const text = translateToast(message, values);
    toast.error(text, { id: text });
};

export const showDeleteToast = (message?: string, values?: ToastValues) => {
    if (!message) return;
    toast.error(translateToast(message, values), {
        style: {
            borderRadius: "8px",
            background: "#fff1f2",
            color: "#be123c",
            border: "1px solid #fecdd3",
            fontWeight: 600,
            fontSize: "13px",
        },
        iconTheme: {
            primary: "#e11d48",
            secondary: "#ffffff",
        },
    });
};
