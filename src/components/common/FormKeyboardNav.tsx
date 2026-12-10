import React, { useRef } from "react";
import {
  useFormKeyboardNavigation,
  FormKeyboardNavOptions,
} from "@/hooks/useFormKeyboardNavigation";

export interface FormKeyboardNavProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "onSubmit">,
    FormKeyboardNavOptions {
  /**
   * The HTML tag to render as the container (e.g. 'form', 'div', 'section').
   * Defaults to 'div'.
   */
  as?: "div" | "form" | "section" | "article";
  /**
   * Optional form submit handler when `as="form"`
   */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}

/**
 * Reusable container that automatically focuses the first interactive field on open/mount
 * and provides Enter keyboard navigation (plus Arrow keys with `enableArrowNavigation`).
 */
export const FormKeyboardNav: React.FC<FormKeyboardNavProps> = ({
  as: Component = "div",
  autoFocusFirst = true,
  autoFocusDelay = 60,
  enableArrowKeys = true,
  enableArrowNavigation = true,
  enableEnterNavigation = true,
  resumeFocusOnEnter = true,
  customSelector,
  isActive = true,
  children,
  className = "",
  onSubmit,
  ...restProps
}) => {
  const containerRef = useRef<HTMLElement | null>(null);

  useFormKeyboardNavigation(containerRef, {
    autoFocusFirst,
    autoFocusDelay,
    enableArrowKeys,
    enableArrowNavigation,
    enableEnterNavigation,
    resumeFocusOnEnter,
    customSelector,
    isActive,
  });

  if (Component === "form") {
    return (
      <form
        ref={containerRef as React.RefObject<HTMLFormElement>}
        onSubmit={onSubmit}
        className={className}
        {...(restProps as React.FormHTMLAttributes<HTMLFormElement>)}
      >
        {children}
      </form>
    );
  }

  return (
    <Component
      ref={containerRef as any}
      className={className}
      {...(restProps as any)}
    >
      {children}
    </Component>
  );
};

export default FormKeyboardNav;
