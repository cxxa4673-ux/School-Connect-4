import React from 'react';

/**
 * Transitional shared host for existing, CSS-owned screen templates.
 *
 * Unlike Button's product variants, these controls retain their template's
 * geometry and palette. They remain native buttons (including the browser's
 * default submit behavior) and inherit the app-wide focus-visible treatment.
 * New work should use Button/Chip; the template inventory is ratcheted so this
 * escape hatch cannot silently grow while screens are migrated.
 */
export interface TemplateButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Disable activation and expose the pending state to assistive technology. */
  busy?: boolean;
}

export const TemplateButton = React.forwardRef<HTMLButtonElement, TemplateButtonProps>(
  function TemplateButton({ busy = false, disabled, 'aria-busy': ariaBusy, ...props }, ref) {
    return <button {...props} ref={ref} disabled={disabled || busy} aria-busy={busy ? true : ariaBusy} />;
  },
);
