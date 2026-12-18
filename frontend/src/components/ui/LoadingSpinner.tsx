import React from "react";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = "md",
  className = ""
}) => {
  const sizes = {
    sm: "w-5 h-5 border-2",
    md: "w-10 h-10 border-3",
    lg: "w-16 h-16 border-4"
  };

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div className="relative flex items-center justify-center">
        {/* Outer glowing halo */}
        <div
          className={`absolute ${sizes[size]} rounded-full border-solid border-t-accent border-r-transparent border-b-primary border-l-transparent animate-spin`}
          style={{ animationDuration: "0.8s" }}
        />
        {/* Inner reverse spin accent */}
        <div
          className={`absolute ${size === "lg" ? "w-10 h-10" : size === "md" ? "w-6 h-6" : "w-3 h-3"} rounded-full border border-dashed border-t-trivonSaffron-300 border-r-transparent border-b-trivonNavy-400 border-l-transparent animate-spin`}
          style={{ animationDuration: "1.2s", animationDirection: "reverse" }}
        />
      </div>
    </div>
  );
};

export default LoadingSpinner;
