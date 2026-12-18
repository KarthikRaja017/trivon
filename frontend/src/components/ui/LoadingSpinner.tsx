import React from "react";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}

/** Dual-ring saffron/teal spinner (light theme). */
export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = "md",
  className = "",
  label,
}) => {
  const outer = { sm: "h-6 w-6 border-2", md: "h-11 w-11 border-[3px]", lg: "h-16 w-16 border-4" }[size];
  const inner = { sm: "h-3 w-3", md: "h-6 w-6", lg: "h-9 w-9" }[size];
  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`} role="status" aria-label={label ?? "Loading"}>
      <div className="relative flex items-center justify-center">
        <div
          className={`${outer} animate-spin rounded-full border-primary-100 border-t-primary`}
          style={{ animationDuration: "0.8s" }}
        />
        <div
          className={`absolute ${inner} animate-spin rounded-full border border-dashed border-accent-100 border-t-accent`}
          style={{ animationDuration: "1.3s", animationDirection: "reverse" }}
        />
      </div>
      {label && <span className="text-xs font-semibold text-textSecondary">{label}</span>}
    </div>
  );
};

export default LoadingSpinner;
