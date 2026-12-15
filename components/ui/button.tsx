import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = {
  variant: {
    default:
      "border border-transparent bg-primary text-primary-foreground hover:opacity-90",
    secondary: "border border-border-subtle bg-elevated text-foreground hover:bg-hover",
    outline: "border border-default bg-transparent text-foreground hover:bg-hover",
    ghost: "text-foreground hover:bg-hover",
    subtle:
      "border border-default bg-elevated text-foreground hover:border-emerald/40 hover:text-emerald",
    destructive:
      "border border-crimson/30 bg-crimson/12 text-red-700 hover:border-crimson hover:bg-crimson hover:text-white dark:text-red-300 dark:hover:text-white",
    link: "text-foreground underline-offset-4 hover:underline",
  },
  size: {
    default: "h-10 px-4 py-2 text-sm",
    sm: "h-10 lg:h-9 px-3 text-sm",
    lg: "h-12 px-6 text-base",
    icon: "h-11 w-11 lg:h-9 lg:w-9",
  },
};

type ButtonVariant = keyof typeof buttonVariants.variant;
type ButtonSize = keyof typeof buttonVariants.size;

interface GetButtonClassesOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

const BUTTON_BASE_CLASSES =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50";

/**
 * Builds button styling classes so links and custom triggers can share Button's design tokens.
 */
function getButtonClasses({
  variant = "default",
  size = "default",
  className,
}: GetButtonClassesOptions = {}): string {
  return cn(
    BUTTON_BASE_CLASSES,
    buttonVariants.variant[variant],
    buttonVariants.size[size],
    className
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        className={getButtonClasses({ variant, size, className })}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export {
  Button,
  buttonVariants,
  getButtonClasses,
  type ButtonProps,
  type ButtonVariant,
  type ButtonSize,
  type GetButtonClassesOptions,
};
