"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]">
      <div
        className={`w-full ${maxWidth} rounded-2xl border border-[var(--of-border)] bg-[var(--of-surface)] shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-[var(--of-border)]">
          <div>
            <h3 className="text-base font-semibold text-[var(--of-text)]">{title}</h3>
            {description && (
              <p className="text-xs text-[var(--of-text-secondary)] mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--of-text-secondary)] hover:bg-[var(--of-surface-muted)] hover:text-[var(--of-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

