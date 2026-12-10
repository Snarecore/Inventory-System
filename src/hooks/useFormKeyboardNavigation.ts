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
  /** Rebind listeners when the container is replaced. */
  contentKey?: string | number;
  /** Resume keyboard focus outside a native form in a dedicated form container. */
  resumeFocusOnEnter?: boolean;
}

export const FORM_NAV_ROOT_ATTR = "data-form-nav-root";
/** Leaves an element (and its children) out of Enter / Arrow navigation. */
export const FORM_NAV_SKIP_ATTR = "data-nav-skip";
export const FORM_NAV_ENTER_NEXT_ATTR = "data-nav-enter-next";
export const FORM_NAV_ANCHOR_ATTR = "data-nav-anchor";
/** On a wrapper of option buttons: "true" selects on arrows, "enter" selects on Enter only. */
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
type FormFocus = {
  root: HTMLElement;
  scope: HTMLElement;
  control: HTMLElement | null;
  mouseAction: HTMLElement | null;
};

let lastFormFocus: FormFocus | null = null;
const NAV_ROOT_SELECTOR = `[${FORM_NAV_ROOT_ATTR}]`;
const NAV_SKIP_SELECTOR = `[${FORM_NAV_SKIP_ATTR}="true"]`;

const NON_TEXT_INPUT_TYPES = ["checkbox", "radio", "date", "time", "file", "button", "submit", "reset"];

function isReadOnly(el: HTMLElement): boolean {
  if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.readOnly) {
    return true;
  }
  return el.getAttribute("aria-readonly") === "true";
}

function isTabStop(el: HTMLElement): boolean {
  if (
    el.matches(":disabled") ||
    el.tabIndex < 0 ||
    Boolean(el.closest("[inert]"))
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

function getFocusableElements(container: HTMLElement, selector: string, forTab = false): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((el) =>
    isTabStop(el) && (forTab || (
      el.getAttribute("aria-disabled") !== "true" &&
      !isReadOnly(el) &&
      !el.closest(`[${FORM_NAV_SKIP_ATTR}="true"], .ql-toolbar`)
    ))
  );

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

export function getTabStops(container: HTMLElement): HTMLElement[] {
  return getFocusableElements(container, DEFAULT_FOCUSABLE_SELECTOR, true);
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

function getChoiceGroup(el: HTMLElement): HTMLElement | null {
  return el.closest(`[${FORM_NAV_CHOICE_GROUP_ATTR}="true"], [${FORM_NAV_CHOICE_GROUP_ATTR}="enter"]`);
}

function getAdjacentTarget(fields: HTMLElement[], from: HTMLElement, direction: NavDirection): HTMLElement | undefined {
  const index = fields.indexOf(from);
  if (index === -1) return;

  const group = getChoiceGroup(from);
  let nextIndex = index + direction;
  while (group && fields[nextIndex] && group.contains(fields[nextIndex])) nextIndex += direction;

  const target = fields[nextIndex];
  if (!target) return;
  const nextGroup = getChoiceGroup(target);
  return (nextGroup && fields.find((field) => nextGroup.contains(field) && field.getAttribute("aria-pressed") === "true")) || target;
}

function isRichText(el: HTMLElement): boolean {
  return el.isContentEditable || Boolean(el.closest(".ql-editor"));
}

function enterAdvancesTextarea(el: HTMLTextAreaElement): boolean {
  return Boolean(el.form || el.dataset.navEnterAdvance === "true");
}

export function isFormField(el: HTMLElement): boolean {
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
    if (isRichText(el)) return e.ctrlKey || e.metaKey ? 1 : null;
    if (el instanceof HTMLTextAreaElement) {
      return e.ctrlKey || e.metaKey || (enterAdvancesTextarea(el) && !e.shiftKey) ? 1 : null;
    }
    if (isButtonLike(el) && !e.shiftKey) return null;
    if (el instanceof HTMLInputElement && ["file", "color", "image"].includes(el.type)) return null;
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
    if (["radio", "range", "date", "time", "datetime-local", "month", "week"].includes(type)) return null;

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
  return el.closest<HTMLElement>(NAV_ROOT_SELECTOR) ?? document.body;
}

function getFieldOrder(container: HTMLElement, from: HTMLElement, selector: string): HTMLElement[] {
  const fields = getFocusableElements(container, selector);
  const form = from.closest("form");
  return form ? fields.filter((field) => field.closest("form") === form) : fields;
}

function getEnterTarget(fields: HTMLElement[], from: HTMLElement, direction: NavDirection): HTMLElement | undefined {
  const anchor = direction === 1 ? from.getAttribute(FORM_NAV_ENTER_NEXT_ATTR) : null;
  return (anchor && fields.find((field) => field.getAttribute(FORM_NAV_ANCHOR_ATTR) === anchor))
    || getAdjacentTarget(fields, from, direction);
}

/** Moves focus to the next (1) or previous (-1) field in `from`'s form root. */
export function focusAdjacentField(
  from: HTMLElement,
  direction: NavDirection = 1,
  selector: string = DEFAULT_FOCUSABLE_SELECTOR
): boolean {
  const list = getFieldOrder(findNavRoot(from), from, selector);
  const target = getEnterTarget(list, from, direction);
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
    contentKey,
    resumeFocusOnEnter = false,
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
  }, [isActive, autoFocusFirst, autoFocusDelay, selector, containerRef, contentKey]);

  useEffect(() => {
    if (!isActive || (!enableEnterNavigation && !enableArrowNavigation)) return;

    const container = containerRef.current;
    if (!container) return;
    container.setAttribute(FORM_NAV_ROOT_ATTR, "true");

    let pendingPicker: HTMLSelectElement | null = null;

    const rememberFocus = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (event.type === "focusin" && (target === document.body || target === document.documentElement)) return;
      const targetRoot = target.closest(NAV_ROOT_SELECTOR);
      if (targetRoot !== container) {
        const insideSameMain = event.type !== "focusin" && targetRoot?.contains(container) &&
          target.closest("main") === container.closest("main") &&
          !target.closest(`form, ${DEFAULT_FOCUSABLE_SELECTOR}`);
        if (lastFormFocus?.root === container && !insideSameMain) lastFormFocus = null;
        return;
      }

      const previous = lastFormFocus?.root === container ? lastFormFocus : null;
      const form = target.closest("form");
      const action = target.closest<HTMLElement>("button, [role='button'], input[type='button']");
      const scope = form && container.contains(form) ? form
        : !action && event.type !== "focusin" && previous?.scope.isConnected ? previous.scope
        : resumeFocusOnEnter ? container : null;
      if (!scope) {
        if (previous) lastFormFocus = null;
        return;
      }

      const control = event.type === "focusin" && target instanceof HTMLElement &&
        target.matches(selector) && !target.closest(NAV_SKIP_SELECTOR) ? target : null;
      lastFormFocus = {
        root: container,
        scope,
        control: control ?? (previous?.scope === scope ? previous.control : null),
        mouseAction: event.type === "click" && event instanceof MouseEvent && event.detail > 0
          ? target.closest<HTMLElement>(selector) : null,
      };
    };

    const recoverFocus = (event: NavKeyboardEvent, active: Element | null): boolean => {
      const resume = lastFormFocus;
      if (!enableEnterNavigation || event.key !== "Enter" || event.altKey || event.ctrlKey ||
          event.metaKey || event.repeat || !resume || resume.root !== container || !resume.scope.isConnected) return false;

      const lostFocus = !active || active === document.body || active === document.documentElement;
      const mouseAction = active instanceof HTMLElement && active === resume.mouseAction &&
        (active.closest(NAV_SKIP_SELECTOR) || active.tabIndex < 0 || isReadOnly(active));
      if (!lostFocus && !mouseAction) return false;

      const fields = getFocusableElements(resume.scope, selector)
        .filter((field) => field.closest(NAV_ROOT_SELECTOR) === container);
      const afterAction = mouseAction && fields.find((field) =>
        active.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING
      );
      const target = afterAction || (resume.control && fields.includes(resume.control) ? resume.control : null)
        || fields.find(isFormField) || fields[0];
      if (!target) return false;

      event.preventDefault();
      event.__formKeyboardNavHandled = true;
      focusField(target);
      return true;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const e = event as NavKeyboardEvent;
      if (!["Enter", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      if (e.altKey || e.isComposing || e.defaultPrevented) return;
      if (e.__formKeyboardNavHandled) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (recoverFocus(e, activeEl)) return;
      if (!activeEl || !container.contains(activeEl)) return;
      if (activeEl.closest(`[${FORM_NAV_ROOT_ATTR}]`) !== container) return;
      if (activeEl.closest(`[${FORM_NAV_SKIP_ATTR}="true"]`)) return;
      const finishMultiline = e.key === "Enter" && (e.ctrlKey || e.metaKey) &&
        (activeEl instanceof HTMLTextAreaElement || isRichText(activeEl));
      if ((e.ctrlKey || e.metaKey) && !finishMultiline) return;
      const editingMultiline = !finishMultiline && (isRichText(activeEl) ||
        (activeEl instanceof HTMLTextAreaElement && (!enterAdvancesTextarea(activeEl) || e.shiftKey)));
      if (enableEnterNavigation && e.key === "Enter" && e.repeat && !editingMultiline) {
        e.preventDefault();
        return;
      }

      const isComboboxExpanded =
        activeEl.getAttribute("aria-expanded") === "true" ||
        Boolean(activeEl.closest('[aria-expanded="true"]')) ||
        Boolean(activeEl.closest('[role="listbox"]'));
      if (isComboboxExpanded) return;

      const choiceGroup = getChoiceGroup(activeEl);
      if (choiceGroup && isButtonLike(activeEl)) {
        const options = getFocusableElements(choiceGroup, selector).filter(isButtonLike);
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          const next = options[options.indexOf(activeEl) + (e.key === "ArrowRight" ? 1 : -1)];
          e.preventDefault();
          e.__formKeyboardNavHandled = true;
          if (next) {
            next.focus();
            if (choiceGroup.getAttribute(FORM_NAV_CHOICE_GROUP_ATTR) === "true") next.click();
          }
          return;
        }
        if (enableEnterNavigation && e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.__formKeyboardNavHandled = true;
          activeEl.click();
          setTimeout(() => {
            if (document.activeElement !== activeEl && document.activeElement !== document.body) return;
            focusAdjacentField(activeEl, 1, selector);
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
        (activeEl.getAttribute(FORM_NAV_TOGGLE_ATTR) === "true" || activeEl.form)
      ) {
        e.preventDefault();
        e.__formKeyboardNavHandled = true;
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
            pendingPicker = null;
          }
        }
      }

      const direction = resolveDirection(e, activeEl, enableEnterNavigation, enableArrowNavigation);
      if (direction === null) return;

      const localList = getFieldOrder(container, activeEl, selector);
      if (!localList.includes(activeEl)) return;

      const target = e.key === "Enter"
        ? getEnterTarget(localList, activeEl, direction)
        : getAdjacentTarget(localList, activeEl, direction);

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
    document.addEventListener("pointerdown", rememberFocus, true);
    document.addEventListener("focusin", rememberFocus, true);
    document.addEventListener("click", rememberFocus, true);
    container.addEventListener("change", handleChange);
    container.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", rememberFocus, true);
      document.removeEventListener("focusin", rememberFocus, true);
      document.removeEventListener("click", rememberFocus, true);
      if (lastFormFocus?.root === container) lastFormFocus = null;
      container.removeEventListener("change", handleChange);
      container.removeEventListener("focusout", handleFocusOut);
      container.removeAttribute(FORM_NAV_ROOT_ATTR);
    };
  }, [isActive, enableEnterNavigation, enableArrowNavigation, selector, containerRef, contentKey, resumeFocusOnEnter]);
}
