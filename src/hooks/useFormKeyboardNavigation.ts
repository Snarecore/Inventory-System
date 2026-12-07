import { useEffect, useRef } from "react";

export interface FormKeyboardNavOptions {
  /** Focus the first field on mount / when active. Default true. */
  autoFocusFirst?: boolean;
  /** Delay (ms) before the initial auto-focus. Default 60. */
  autoFocusDelay?: number;
  /** @deprecated No effect. Use `enableArrowNavigation`. */
  enableArrowKeys?: boolean;
  /** Arrow keys move between fields: `true` everywhere, `"fields"` only from form fields. Default false. */
  enableArrowNavigation?: boolean | "fields";
  /** Enter / Shift+Enter move to the next / previous field. Default true. */
  enableEnterNavigation?: boolean;
  /** Custom selector for focusable elements. */
  customSelector?: string;
  /** Whether the container is active (e.g. modal open). Default true. */
  isActive?: boolean;
}

export const FORM_NAV_ROOT_ATTR = "data-form-nav-root";
/** Leaves an element (and its children) out of Enter / Arrow navigation. */
export const FORM_NAV_SKIP_ATTR = "data-nav-skip";
export const FORM_NAV_ENTER_NEXT_ATTR = "data-nav-enter-next";
export const FORM_NAV_ANCHOR_ATTR = "data-nav-anchor";
/** On a wrapper of option buttons: Enter picks and moves past the group, Left / Right switch. */
export const FORM_NAV_CHOICE_GROUP_ATTR = "data-nav-choice-group";
/** On a checkbox: Enter ticks / unticks it, then moves on. */
export const FORM_NAV_TOGGLE_ATTR = "data-nav-toggle";

export const DEFAULT_FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'iframe',
  'object',
  'embed',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
  '[role="combobox"]',
  '[data-form-nav="true"]',
].join(", ");

type NavDirection = 1 | -1;
type NavKeyboardEvent = KeyboardEvent & { __formKeyboardNavHandled?: boolean };

const NON_TEXT_INPUT_TYPES = ["checkbox", "radio", "date", "time", "file", "button", "submit", "reset"];

function isReadOnly(el: HTMLElement): boolean {
  if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.readOnly) {
    return true;
  }
  return el.getAttribute("aria-readonly") === "true";
}

function isNavigable(el: HTMLElement): boolean {
  if (
    !el ||
    el.hasAttribute("disabled") ||
    el.getAttribute("aria-disabled") === "true" ||
    el.tabIndex < 0 ||
    isReadOnly(el) ||
    Boolean(el.closest("[inert]")) ||
    Boolean(el.closest(`[${FORM_NAV_SKIP_ATTR}="true"]`))
  ) {
    return false;
  }

  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getFocusableElements(container: HTMLElement, selector: string): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(isNavigable);

  const tabStops = candidates.filter((element) => {
    if (!(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name) {
      return true;
    }

    const radioGroup = candidates.filter(
      (candidate): candidate is HTMLInputElement =>
        candidate instanceof HTMLInputElement &&
        candidate.type === "radio" &&
        candidate.name === element.name &&
        candidate.form === element.form
    );
    const checkedRadio = radioGroup.find((radio) => radio.checked);
    return element === (checkedRadio || radioGroup[0]);
  });

  return tabStops
    .map((element, index) => ({ element, index }))
    .sort((a, b) => {
      const aOrder = a.element.tabIndex > 0 ? a.element.tabIndex : Number.MAX_SAFE_INTEGER;
      const bOrder = b.element.tabIndex > 0 ? b.element.tabIndex : Number.MAX_SAFE_INTEGER;
      return aOrder - bOrder || a.index - b.index;
    })
    .map(({ element }) => element);
}

function focusField(el: HTMLElement) {
  try {
    el.focus({ preventScroll: false });

    if (el instanceof HTMLInputElement && !NON_TEXT_INPUT_TYPES.includes(el.type.toLowerCase())) {
      el.select?.();
    }

    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  } catch (err) {
    console.debug("Focus field suppressed:", err);
  }
}

function getCaret(el: HTMLInputElement | HTMLTextAreaElement) {
  try {
    const { selectionStart: start, selectionEnd: end } = el;
    if (start === null || end === null) return null;
    return { start, end, length: el.value.length };
  } catch {
    return null;
  }
}

function isButtonLike(el: HTMLElement): boolean {
  return (
    el.tagName === "BUTTON" ||
    el.tagName === "A" ||
    el.getAttribute("role") === "button" ||
    (el instanceof HTMLInputElement && ["submit", "button", "reset"].includes(el.type.toLowerCase()))
  );
}

function isRichText(el: HTMLElement): boolean {
  return el.isContentEditable || Boolean(el.closest(".ql-editor"));
}

function isFormField(el: HTMLElement): boolean {
  if (el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !["button", "submit", "reset", "image"].includes(el.type.toLowerCase());
  }
  return el.getAttribute("role") === "combobox";
}

function resolveDirection(
  e: KeyboardEvent,
  el: HTMLElement,
  enterEnabled: boolean,
  arrowMode: boolean | "fields"
): NavDirection | null {
  if (e.key === "Enter") {
    if (!enterEnabled) return null;
    if (el.tagName === "TEXTAREA" || isRichText(el) || isButtonLike(el)) return null;
    return e.shiftKey ? -1 : 1;
  }

  if (!arrowMode || e.shiftKey) return null;
  if (arrowMode === "fields" && !isFormField(el)) return null;

  const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
  const vertical = e.key === "ArrowDown" || e.key === "ArrowUp";
  const direction: NavDirection = forward ? 1 : -1;

  if (isRichText(el)) return null;

  if (el instanceof HTMLSelectElement) {
    return vertical ? null : direction;
  }

  if (el instanceof HTMLTextAreaElement) {
    const caret = getCaret(el);
    if (!caret || caret.start !== caret.end) return null;
    if (direction === -1) return caret.start === 0 ? -1 : null;
    return caret.end === caret.length ? 1 : null;
  }

  if (el instanceof HTMLInputElement) {
    const type = el.type.toLowerCase();
    if (type === "radio") return null;

    const caret = getCaret(el);
    if (!caret || vertical) return direction;

    const wholeValueSelected = caret.length > 0 && caret.start === 0 && caret.end === caret.length;
    if (wholeValueSelected) return direction;
    if (caret.start !== caret.end) return null;
    if (direction === -1) return caret.start === 0 ? -1 : null;
    return caret.end === caret.length ? 1 : null;
  }

  return direction;
}

function findNavRoot(el: HTMLElement): HTMLElement {
  return el.closest<HTMLElement>(`[${FORM_NAV_ROOT_ATTR}]`) ?? document.body;
}

/** Moves focus to the next (1) or previous (-1) field in `from`'s form root. */
export function focusAdjacentField(
  from: HTMLElement,
  direction: NavDirection = 1,
  selector: string = DEFAULT_FOCUSABLE_SELECTOR
): boolean {
  const list = getFocusableElements(findNavRoot(from), selector);
  const index = list.indexOf(from);
  if (index === -1) return false;
  const target = list[index + direction];
  if (!target) return false;
  focusField(target);
  return true;
}

/** Enter / Arrow keyboard navigation for forms, modals, drawers and layouts. */
export function useFormKeyboardNavigation<T extends HTMLElement = HTMLElement>(
  containerRef: React.RefObject<T | null>,
  options: FormKeyboardNavOptions = {}
) {
  const {
    autoFocusFirst = true,
    autoFocusDelay = 60,
    enableEnterNavigation = true,
    enableArrowNavigation = false,
    customSelector,
    isActive = true,
  } = options;

  const selector = customSelector || DEFAULT_FOCUSABLE_SELECTOR;
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isActive || !autoFocusFirst) return;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    let observer: MutationObserver | null = null;
    let userInteracted = false;

    const container = containerRef.current;
    if (!container) return;

    const onUserInteraction = () => {
      userInteracted = true;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    };

    container.addEventListener("pointerdown", onUserInteraction, { once: true, passive: true });
    container.addEventListener("keydown", onUserInteraction, { once: true, passive: true });

    const attemptFocusFirst = () => {
      if (userInteracted) return false;
      const currentContainer = containerRef.current;
      if (!currentContainer) return false;

      const candidates = getFocusableElements(currentContainer, selector);

      if (candidates.length === 0) return false;

      const firstCandidate = candidates.find(isFormField) ?? candidates[0];
      const activeEl = document.activeElement as HTMLElement | null;

      if (activeEl === firstCandidate) return true;

      const isFocusedInside = activeEl && currentContainer.contains(activeEl);
      const nextField = candidates[candidates.indexOf(firstCandidate) + 1];
      if (!isFocusedInside || !isFormField(activeEl) || activeEl === nextField) {
        focusField(firstCandidate);
        return true;
      }

      return false;
    };

    timeoutRef.current = setTimeout(() => {
      attemptFocusFirst();

      if (typeof window !== "undefined" && window.MutationObserver) {
        observer = new MutationObserver(() => {
          if (!userInteracted) {
            attemptFocusFirst();
          }
        });

        observer.observe(container, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["disabled", "aria-disabled", "tabindex", "class", "style"],
        });
      }
    }, autoFocusDelay);

    const cleanupTimer = setTimeout(() => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    }, 1200);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      clearTimeout(cleanupTimer);
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      container.removeEventListener("pointerdown", onUserInteraction);
      container.removeEventListener("keydown", onUserInteraction);
    };
  }, [isActive, autoFocusFirst, autoFocusDelay, selector, containerRef]);

  useEffect(() => {
    if (!isActive || (!enableEnterNavigation && !enableArrowNavigation)) return;

    const container = containerRef.current;
    if (!container) return;
    container.setAttribute(FORM_NAV_ROOT_ATTR, "true");

    let pendingPicker: HTMLSelectElement | null = null;

    const handleKeyDown = (event: KeyboardEvent) => {
      const e = event as NavKeyboardEvent;
      if (!["Enter", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
      if (e.__formKeyboardNavHandled) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (!activeEl || !container.contains(activeEl)) return;
      if (activeEl.closest(`[${FORM_NAV_ROOT_ATTR}]`) !== container) return;
      if (activeEl.closest(`[${FORM_NAV_SKIP_ATTR}="true"]`)) return;

      const isComboboxExpanded =
        activeEl.getAttribute("aria-expanded") === "true" ||
        Boolean(activeEl.closest('[aria-expanded="true"]')) ||
        Boolean(activeEl.closest('[role="listbox"]'));
      if (isComboboxExpanded) return;

      const choiceGroup = activeEl.closest<HTMLElement>(`[${FORM_NAV_CHOICE_GROUP_ATTR}="true"]`);
      if (choiceGroup && isButtonLike(activeEl)) {
        const options = getFocusableElements(choiceGroup, selector).filter(isButtonLike);
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          const next = options[options.indexOf(activeEl) + (e.key === "ArrowRight" ? 1 : -1)];
          e.preventDefault();
          e.__formKeyboardNavHandled = true;
          if (next) {
            next.focus();
            next.click();
          }
          return;
        }
        if (enableEnterNavigation && e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.__formKeyboardNavHandled = true;
          if (e.repeat) return;
          activeEl.click();
          setTimeout(() => {
            const list = getFocusableElements(container, selector);
            const members = list.filter((el) => choiceGroup.contains(el));
            const last = members[members.length - 1] ?? activeEl;
            const target = list[list.indexOf(last) + 1];
            if (target) focusField(target);
          }, 0);
          return;
        }
      }

      if (
        enableEnterNavigation &&
        e.key === "Enter" &&
        !e.shiftKey &&
        activeEl instanceof HTMLInputElement &&
        activeEl.type === "checkbox" &&
        activeEl.getAttribute(FORM_NAV_TOGGLE_ATTR) === "true"
      ) {
        e.preventDefault();
        e.__formKeyboardNavHandled = true;
        if (e.repeat) return;
        activeEl.click();
        setTimeout(() => {
          if (document.activeElement === activeEl || document.activeElement === document.body) {
            focusAdjacentField(activeEl, 1, selector);
          }
        }, 0);
        return;
      }

      if (
        enableEnterNavigation &&
        e.key === "Enter" &&
        !e.shiftKey &&
        activeEl instanceof HTMLSelectElement &&
        activeEl.value === ""
      ) {
        if (pendingPicker === activeEl) {
          pendingPicker = null;
        } else if (typeof activeEl.showPicker === "function") {
          try {
            activeEl.showPicker();
            pendingPicker = activeEl;
            e.preventDefault();
            e.__formKeyboardNavHandled = true;
            return;
          } catch {
            pendingPicker = null;
          }
        }
      }

      const direction = resolveDirection(e, activeEl, enableEnterNavigation, enableArrowNavigation);
      if (direction === null) return;

      const focusableList = getFocusableElements(container, selector);
      const currentIndex = focusableList.indexOf(activeEl);
      if (currentIndex === -1) return;

      let target: HTMLElement | undefined = focusableList[currentIndex + direction];

      const enterNext = activeEl.getAttribute(FORM_NAV_ENTER_NEXT_ATTR);
      if (e.key === "Enter" && direction === 1 && enterNext) {
        const anchor = container.querySelector<HTMLElement>(`[${FORM_NAV_ANCHOR_ATTR}="${enterNext}"]`);
        if (anchor && focusableList.includes(anchor)) target = anchor;
      }

      if (!target) return;

      e.preventDefault();
      e.__formKeyboardNavHandled = true;
      focusField(target);
    };

    const handleChange = (event: Event) => {
      const select = event.target;
      if (!(select instanceof HTMLSelectElement) || select !== pendingPicker) return;
      pendingPicker = null;
      requestAnimationFrame(() => {
        if (document.activeElement === select) focusAdjacentField(select, 1, selector);
      });
    };

    const handleFocusOut = (event: FocusEvent) => {
      if (event.target === pendingPicker) pendingPicker = null;
    };

    document.addEventListener("keydown", handleKeyDown);
    container.addEventListener("change", handleChange);
    container.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      container.removeEventListener("change", handleChange);
      container.removeEventListener("focusout", handleFocusOut);
      container.removeAttribute(FORM_NAV_ROOT_ATTR);
    };
  }, [isActive, enableEnterNavigation, enableArrowNavigation, selector, containerRef]);
}
