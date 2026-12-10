import { useLayoutEffect, useRef, type RefObject } from "react";
import { focusAdjacentField, getTabStops, isFormField } from "./useFormKeyboardNavigation";

const openDialogs: Array<{ panel: HTMLElement; openers: Element[] }> = [];

interface DialogKeyboardOptions {
  isOpen: boolean;
  onEscape?: () => void;
  autoFocusFirst?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  advanceOnCloseRef?: RefObject<boolean>;
  contentKey?: string | number;
}

export function useDialogKeyboard(
  panelRef: RefObject<HTMLElement | null>,
  options: DialogKeyboardOptions
) {
  const optionsRef = useRef(options);
  const openersRef = useRef<Element[]>([]);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const { isOpen, contentKey } = options;
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!isOpen) {
      openersRef.current = [];
      return;
    }
    if (!panel) return;

    const opener = document.activeElement;
    const parent = openDialogs.at(-1);
    if (opener && opener !== document.body && !panel.contains(opener)) {
      openersRef.current = [opener, ...(parent?.openers ?? [])];
    }
    const dialog = { panel, openers: openersRef.current };
    openDialogs.push(dialog);
    const stops = getTabStops(panel);
    const { autoFocusFirst = true, initialFocusRef } = optionsRef.current;
    const preferred = initialFocusRef?.current;
    if (preferred && stops.includes(preferred)) {
      preferred.focus();
    } else if (!panel.contains(opener)) {
      const firstField = autoFocusFirst && stops.find(isFormField);
      (firstField || stops[0] || panel).focus();
    }

    let lastFocused = panel.contains(document.activeElement) ? document.activeElement : null;
    const rememberFocus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && event.target !== panel) lastFocused = event.target;
    };
    panel.addEventListener("focusin", rememberFocus);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        openDialogs.at(-1) !== dialog ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey
      ) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) optionsRef.current.onEscape?.();
        return;
      }
      if (event.key === "Enter" && !event.repeat &&
          (document.activeElement === panel || !panel.contains(document.activeElement))) {
        event.preventDefault();
        const tabStops = getTabStops(panel);
        const previous = tabStops.find((stop) => stop === lastFocused);
        (previous ?? tabStops.find(isFormField) ?? tabStops[0] ?? panel).focus();
        return;
      }
      if (event.key !== "Tab") return;

      const tabStops = getTabStops(panel);
      const active = document.activeElement;
      const index = tabStops.findIndex((stop) => stop === active);
      if (index < 0 || (event.shiftKey ? index === 0 : index === tabStops.length - 1)) {
        event.preventDefault();
        ((event.shiftKey ? tabStops.at(-1) : tabStops[0]) ?? panel).focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      panel.removeEventListener("focusin", rememberFocus);
      const advanceOnCloseRef = optionsRef.current.advanceOnCloseRef;
      const advance = advanceOnCloseRef?.current;
      if (advanceOnCloseRef) advanceOnCloseRef.current = false;
      const wasTop = openDialogs.at(-1) === dialog;
      openDialogs.splice(openDialogs.lastIndexOf(dialog), 1);
      if (!wasTop) return;

      queueMicrotask(() => {
        const top = openDialogs.at(-1)?.panel;
        if (top?.contains(document.activeElement)) return;
        const target = dialog.openers.find(
          (element): element is HTMLElement => element instanceof HTMLElement &&
            element !== document.body && element.isConnected && (!top || top.contains(element))
        );
        if (target && (!advance || !focusAdjacentField(target))) target.focus();
        if (top && !top.contains(document.activeElement)) (getTabStops(top)[0] ?? top).focus();
      });
    };
  }, [isOpen, panelRef, contentKey]);
}
