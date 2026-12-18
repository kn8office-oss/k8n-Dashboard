import React from "react";
import { cn, getInitials } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  ONLINE: "bg-[#16A37A]",
  BUSY: "bg-[#E85D75]",
  IN_MEETING: "bg-[#6258E8]",
  AWAY: "bg-[#F4A340]",
  OFFLINE: "bg-[#7A8498]",
};

export function Avatar({
  name,
  availability,
  size = "md",
  className,
}: {
  name: string;
  availability?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    sm: "h-7 w-7 text-[11px]",
    md: "h-9 w-9 text-xs",
    lg: "h-12 w-12 text-sm",
  };

  return (
    <div className={cn("relative inline-flex shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-full bg-gradient-to-br from-[#6258E8] to-[#4F7DF3] font-semibold text-white select-none",
          sizes[size]
        )}
      >
        {getInitials(name)}
      </div>
      {availability && (
        <span
          title={availability.replace("_", " ")}
          className={cn(
            "absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-[var(--of-surface)]",
            STATUS_COLORS[availability] || "bg-[#7A8498]"
          )}
        />
      )}
    </div>
  );
}

