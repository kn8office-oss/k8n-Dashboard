import React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "primary" | "secondary" | "success" | "warning" | "danger";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: "bg-[var(--of-surface-muted)] text-[var(--of-text-secondary)]",
  primary: "bg-[#6258E8]/12 text-[#6258E8]",
  secondary: "bg-[#4F7DF3]/12 text-[#4F7DF3]",
  success: "bg-[#16A37A]/12 text-[#16A37A]",
  warning: "bg-[#F4A340]/15 text-[#D98218]",
  danger: "bg-[#E85D75]/12 text-[#E85D75]",
};

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

