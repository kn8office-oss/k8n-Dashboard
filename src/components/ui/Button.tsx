import React from "react";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-[#6258E8] text-white hover:bg-[#5247D8] shadow-sm",
    secondary:
      "bg-[#4F7DF3] text-white hover:bg-[#3E6CE0] shadow-sm",
    outline:
      "border border-[var(--of-border)] bg-[var(--of-surface)] text-[var(--of-text)] hover:bg-[var(--of-surface-muted)]",
    ghost:
      "text-[var(--of-text-secondary)] hover:text-[var(--of-text)] hover:bg-[var(--of-surface-muted)]",
    danger:
      "bg-[#E85D75] text-white hover:bg-[#D64B63] shadow-sm",
  };

  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-9 px-4 text-sm rounded-xl gap-2",
    lg: "h-11 px-5 text-sm rounded-xl gap-2",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

