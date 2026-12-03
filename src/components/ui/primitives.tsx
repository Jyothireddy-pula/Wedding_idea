import * as React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "gold";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-maroon text-ivory hover:bg-maroon-dark active:scale-[0.98] shadow-sm",
      secondary:
        "bg-gold-light text-maroon-dark border border-gold/50 hover:bg-gold/25",
      outline:
        "border border-maroon/30 bg-white text-maroon hover:bg-ivory",
      ghost: "text-charcoal hover:bg-maroon/5",
      gold: "bg-gold text-charcoal font-semibold hover:bg-gold-dark hover:text-ivory shadow-sm",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-9 px-3 text-xs rounded-xl",
      md: "min-h-11 px-4 text-sm rounded-xl",
      lg: "min-h-12 px-6 text-base rounded-2xl",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-medium transition-all disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-maroon",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-gold/30 bg-white shadow-card",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  variant = "maroon",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "maroon" | "gold" | "neutral" | "success";
}) {
  const styles = {
    maroon: "bg-maroon/10 text-maroon border-maroon/20",
    gold: "bg-gold-light text-maroon-dark border-gold/50",
    neutral: "bg-stone-100 text-stone-700 border-stone-200",
    success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-charcoal placeholder:text-stone-400 focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/15",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-stone-400 focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/15",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
