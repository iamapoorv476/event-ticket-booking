import { useId } from "react";
import type { ButtonHTMLAttributes, InputHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "danger";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-vermilion-deep text-white hover:bg-ink",
  secondary: "border border-ink/80 text-ink hover:bg-ink hover:text-paper",
  danger: "bg-ink text-paper hover:bg-vermilion-deep",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${buttonVariants[variant]} ${className}`}
      {...props}
    />
  );
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
};

/** Labelled input with its error or hint linked for screen readers. */
export function TextField({ label, error, hint, id, className = "", ...inputProps }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={inputId} className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error !== undefined ? true : undefined}
        aria-describedby={message !== undefined ? messageId : undefined}
        className={`rounded-xl border bg-white/70 px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft/60 focus:border-ink ${error !== undefined ? "border-vermilion-deep" : "border-ink/20"}`}
        {...inputProps}
      />
      {message !== undefined && (
        <p id={messageId} className={error !== undefined ? "text-sm text-vermilion-deep" : "text-xs text-ink-soft"}>
          {message}
        </p>
      )}
    </div>
  );
}