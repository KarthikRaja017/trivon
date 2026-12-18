import React, { ButtonHTMLAttributes } from "react";

interface LoadingButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  variant?: "primary" | "secondary" | "ghost";
}

export default function LoadingButton({
  isLoading = false,
  children,
  onClick,
  type = "submit",
  disabled,
  className = "",
  variant = "primary",
  ...props
}: LoadingButtonProps) {
  
  // Custom design system classes
  const baseStyle = "btn";
  
  const variants = {
    primary: "bg-primary text-white shadow-primary hover:bg-primary-hover hover:-translate-y-px py-3.5 px-6",
    secondary: "bg-white border border-border text-textPrimary hover:bg-primary-50 hover:border-primary-200 py-3 px-6",
    ghost: "text-textSecondary hover:bg-hoverBg hover:text-primary-700 py-3 px-6",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || isLoading}
      className={`${baseStyle} ${variants[variant]} ${
        disabled || isLoading ? "opacity-60 cursor-not-allowed transform-none" : ""
      } ${className}`}
      {...props}
    >
      {isLoading ? (
        <div className="flex items-center gap-2">
          {/* Glowing Spinner */}
          <svg
            className="animate-spin h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <span>Processing...</span>
        </div>
      ) : (
        children
      )}
    </button>
  );
}
