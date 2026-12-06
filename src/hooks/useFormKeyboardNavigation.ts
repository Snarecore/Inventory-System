import { useEffect, useRef } from "react";

export interface FormKeyboardNavOptions {
  /**
   * Whether to automatically focus the first interactive input/select field on mount or when active.
   * Defaults to true.
   */
  autoFocusFirst?: boolean;
  /**
   * Delay in milliseconds before attempting initial auto-focus.
   * Defaults to 60ms.
   */
  autoFocusDelay?: number;
  /**
   * @deprecated No longer has any effect. Use `enableArrowNavigation` to opt in to arrow keys.
   */
  enableArrowKeys?: boolean;
  /**
   * Whether Arrow keys move between fields (↓ / → next, ↑ / ← previous).
   * Text inputs only leave on ← / → when the caret is at the edge (or the whole value is selected),
   * textareas only at their start / end, and native selects keep ↑ / ↓ for choosing an option.
   * - `true`: from any focusable element in the container (forms, modals, drawers).
   * - `"fields"`: only while a form field (input / select / textarea / combobox) has focus, so
   *   arrows on buttons and links of list pages keep scrolling the page. Used by layout-level roots.
   * Defaults to false.
   */
  enableArrowNavigation?: boolean | "fields";
  /**
   * Whether Enter key advances to the next field (and Shift+Enter moves to the previous field)
   * instead of triggering premature form submit.
   * Defaults to true.
   */
  enableEnterNavigation?: boolean;
  /**
   * Custom query selector string for focusable elements.
   */
  customSelector?: string;
  /**
   * Whether the container is currently active (e.g. modal isOpen).
   * Defaults to true.
   */
  isActive?: boolean;
}

/** Marks a container whose keyboard navigation is owned by this hook. The innermost root wins. */
export const FORM_NAV_ROOT_ATTR = "data-form-nav-root";
/**
 * Put `data-nav-skip="true"` on an element (or any ancestor) to leave it out of Enter / Arrow navigation.
 * Tab still reaches it, so secondary buttons stay accessible.
 */
export const FORM_NAV_SKIP_ATTR = "data-nav-skip";
/** On an input: Enter (forward) jumps to the element carrying the matching `data-nav-anchor`. */
export const FORM_NAV_ENTER_NEXT_ATTR = "data-nav-enter-next";
export const FORM_NAV_ANCHOR_ATTR = "data-nav-anchor";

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

/**
 * Checks whether an element can take part in keyboard navigation:
 * visible, enabled, editable and not opted out with `data-nav-skip`.
 */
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

/**
 * Smoothly focuses a target field and selects its text if applicable.
 */
function focusField(el: HTMLElement) {
  try {
    el.focus({ preventScroll: false });

    // If input has text, select it for immediate typing convenience
    if (el instanceof HTMLInputElement && !NON_TEXT_INPUT_TYPES.includes(el.type.toLowerCase())) {
      el.select?.();
    }

    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  } catch (err) {
    console.debug("Focus field suppressed:", err);
  }
}

/** Caret info for text-like fields; null when the browser exposes none (e.g. type="number"). */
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

/** Decides where (if anywhere) a key press should move focus from the active element. */
function resolveDirection(
  e: KeyboardEvent,
  el: HTMLElement,
  enterEnabled: boolean,
  arrowMode: boolean | "fields"
): NavDirection | null {
  if (e.key === "Enter") {
    if (!enterEnabled) return null;
    // Multi-line text keeps Enter for new lines; buttons and links activate natively.
    if (el.tagName === "TEXTAREA" || isRichText(el) || isButtonLike(el)) return null;
    return e.shiftKey ? -1 : 1;
  }

  if (!arrowMode || e.shiftKey) return null;
  if (arrowMode === "fields" && !isFormField(el)) return null;

  const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
  const vertical = e.key === "ArrowDown" || e.key === "ArrowUp";
  const direction: NavDirection = forward ? 1 : -1;

  if (isRichText(el)) return null;

  // Native select: ↑ / ↓ choose an option, ← / → leave the field.
  if (el instanceof HTMLSelectElement) {
    return vertical ? null : direction;
  }

  // Textarea: only leave from the very start (backwards) or very end (forwards).
  if (el instanceof HTMLTextAreaElement) {
    const caret = getCaret(el);
    if (!caret || caret.start !== caret.end) return null;
    if (direction === -1) return caret.start === 0 ? -1 : null;
    return caret.end === caret.length ? 1 : null;
  }

  if (el instanceof HTMLInputElement) {
    const type = el.type.toLowerCase();
    if (type === "radio") return null; // arrows switch the selected radio natively

    const caret = getCaret(el);
    // No caret API (number, date, checkbox…): arrows always navigate instead of stepping the value.
    if (!caret || vertical) return direction;

    const wholeValueSelected = caret.length > 0 && caret.start === 0 && caret.end === caret.length;
    if (wholeValueSelected) return direction;
    if (caret.start !== caret.end) return null;
    if (direction === -1) return caret.start === 0 ? -1 : null;
    return caret.end === caret.length ? 1 : null;
  }

  // Buttons, closed comboboxes and other focusable widgets.
  return direction;
}

function findNavRoot(el: HTMLElement): HTMLElement {
  return el.closest<HTMLElement>(`[${FORM_NAV_ROOT_ATTR}]`) ?? document.body;
}

/**
 * Moves focus from `from` to the next (1) or previous (-1) navigable field inside its form root.
 * Useful after a custom widget handles a key itself (e.g. picking a dropdown option).
 * Returns true when focus moved.
 */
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

/**
 * Keyboard navigation hook for forms, modals, drawers, and layouts.
 * Enter / Shift+Enter (and optionally the Arrow keys) move focus between interactive fields,
 * skipping disabled, read-only and `data-nav-skip` elements.
 */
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

  // 1. Reactive Auto-focus: focuses the first interactive field (including Select / Combobox)
  // Uses MutationObserver to reliably catch async-loaded selects (like Banks, Suppliers, Categories)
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

      // Start in the first real field (input / select / textarea / combobox), not on a header button.
      const firstCandidate = candidates.find(isFormField) ?? candidates[0];
      const activeEl = document.activeElement as HTMLElement | null;

      // If active element is already the first candidate, perfect
      if (activeEl === firstCandidate) return true;

      // Move focus when nothing inside is focused, when a button grabbed it, or when the next
      // field was focused temporarily while the first one was still async-loading.
      const isFocusedInside = activeEl && currentContainer.contains(activeEl);
      const nextField = candidates[candidates.indexOf(firstCandidate) + 1];
      if (!isFocusedInside || !isFormField(activeEl) || activeEl === nextField) {
        focusField(firstCandidate);
        return true;
      }

      return false;
    };

    // Run after initial mount delay
    timeoutRef.current = setTimeout(() => {
      attemptFocusFirst();

      // Attach MutationObserver to watch for async loading completion (e.g. disabled -> enabled on select)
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

    // Stop observer after safety window (1200ms) to ensure zero persistent overhead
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

  // 2. Enter / Arrow keyboard navigation (runs on document bubble phase so React child onKeyDown runs first)
  useEffect(() => {
    if (!isActive || (!enableEnterNavigation && !enableArrowNavigation)) return;

    const container = containerRef.current;
    if (!container) return;
    container.setAttribute(FORM_NAV_ROOT_ATTR, "true");

    // Native <select> whose option list was opened with Enter and not yet answered.
    let pendingPicker: HTMLSelectElement | null = null;

    const handleKeyDown = (event: KeyboardEvent) => {
      const e = event as NavKeyboardEvent;
      if (!["Enter", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      // Ignore modified keys (Ctrl, Alt, Meta), IME composition, or already-handled events
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
      if (e.__formKeyboardNavHandled) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (!activeEl || !container.contains(activeEl)) return;
      // A nested form root (e.g. a form inside the layout) owns its own navigation.
      if (activeEl.closest(`[${FORM_NAV_ROOT_ATTR}]`) !== container) return;
      // Fields opted out of navigation keep their native key behaviour.
      if (activeEl.closest(`[${FORM_NAV_SKIP_ATTR}="true"]`)) return;

      // Expanded dropdown / combobox / listbox handles its own keys.
      const isComboboxExpanded =
        activeEl.getAttribute("aria-expanded") === "true" ||
        Boolean(activeEl.closest('[aria-expanded="true"]')) ||
        Boolean(activeEl.closest('[role="listbox"]'));
      if (isComboboxExpanded) return;

      // Native select: Enter opens its option list (like the custom dropdowns). If the list was
      // already opened and closed without a choice (Esc / same option), Enter moves on instead,
      // so the cursor never gets stuck re-opening the same list.
      if (
        enableEnterNavigation &&
        e.key === "Enter" &&
        !e.shiftKey &&
        activeEl instanceof HTMLSelectElement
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
            // showPicker unsupported or blocked: fall through to normal Enter navigation.
          }
        }
      }

      const direction = resolveDirection(e, activeEl, enableEnterNavigation, enableArrowNavigation);
      if (direction === null) return;

      const focusableList = getFocusableElements(container, selector);
      const currentIndex = focusableList.indexOf(activeEl);
      if (currentIndex === -1) return;

      let target: HTMLElement | undefined = focusableList[currentIndex + direction];

      // Enter can jump ahead to a named anchor (e.g. empty product search -> discount field).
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

    // A choice made in a list opened with Enter carries the cursor on to the next field
    // (e.g. Card account -> its amount box, which becomes enabled by that choice).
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
