import React from "react";

export default function BrandLoader({ label = "Loading World Tourism…", className = "py-16" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`} role="status" aria-live="polite">
      <img src="/brand/loader.svg" alt="" width={64} height={64} className="h-16 w-16" />
      {label && <p className="text-sm font-medium text-[var(--wt-muted)]">{label}</p>}
    </div>
  );
}
