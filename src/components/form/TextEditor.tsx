import { useEffect, useState } from "react";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import { focusAdjacentField } from "@/hooks/useFormKeyboardNavigation";

interface TextEditorProps {
    value?: string;
    onChange: (value: string) => void;
}

const TextEditor = ({ value = '', onChange }: TextEditorProps) => {
    const [, setWordCount] = useState(0);

    useEffect(() => {
        const text = value.replace(/<[^>]*>/g, "").trim();
        const words = text.split(/\s+/).filter(word => word !== "");
        setWordCount(words.length);
    }, [value]);

    const handleChange = (val: string) => {
        const plainText = val.replace(/<[^>]*>/g, "").trim();
        const words = plainText.split(/\s+/).filter(word => word !== "");
        if (words.length <= 800) {
            onChange(val);
        }
    };

    return (
        <div
            className="w-full hover:cursor-pointer hover:border-[var(--primary-color)]"
            onKeyDownCapture={(e) => {
                if (e.key !== "Enter" || (!e.ctrlKey && !e.metaKey) || e.altKey || e.nativeEvent.isComposing) return;
                if (e.target instanceof HTMLElement && e.target.matches(".ql-editor")) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!e.repeat) focusAdjacentField(e.target);
                }
            }}
        >
            <label className="text-sm font-medium text-[var(--ui-text)] flex gap-1">
                Description
                <span className="text-[var(--ui-danger)]">*</span>
            </label>
            <ReactQuill
                tabIndex={0}
                value={value}
                onChange={handleChange}
                modules={{
                    keyboard: {
                        bindings: {
                            tab: false,
                            indent: false,
                            outdent: false,
                            "indent code-block": false,
                            "outdent code-block": false,
                            "remove tab": false,
                            "table tab": false,
                        },
                    },
                    toolbar: [
                        [{ header: [2, 3, 4, false] }],
                        ["bold", "italic", "underline", "blockquote"],
                        [{ color: [] }, { background: [] }],
                        [{ font: [] }],
                        [{ align: [] }],
                        ["clean"],
                        ['link', 'image', 'video'],
                        ['underline', 'strike', 'blockquote', 'code-block'],
                        ['list', 'bullet', 'ordered'],
                        ['indent', 'outdent'],
                        ['formula', 'video'],
                        ['color', 'background', 'clear'],
                        ['font', 'size', 'height'],
                        ['direction', 'align'],
                        [{ list: "ordered" }, { list: "bullet" }],
                        ["blockquote", "code-block"],
                        [{ align: [] }],
                        ["clean"],
                    ],
                }}
                className="mt-1"
            />
        </div>
    );
};

export default TextEditor;
