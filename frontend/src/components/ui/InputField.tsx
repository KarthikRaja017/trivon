import React, { InputHTMLAttributes } from "react";
import { UseFormRegisterReturn } from "react-hook-form";

interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string;
  register?: UseFormRegisterReturn;
  rightElement?: React.ReactNode;
  hint?: React.ReactNode;
}

export default function InputField({
  label,
  name,
  type = "text",
  placeholder,
  error,
  register,
  rightElement,
  hint,
  className = "",
  ...props
}: InputFieldProps) {
  return (
    <div className={`space-y-1.5 w-full text-left ${className}`}>
      <div className="flex justify-between items-center">
        <label htmlFor={name} className="text-xs font-semibold text-textPrimary tracking-wide">
          {label}
        </label>
        {hint && <span className="text-[11px] text-textSecondary">{hint}</span>}
      </div>
      
      <div className="relative flex items-center">
        <input
          id={name}
          type={type}
          placeholder={placeholder}
          {...(register || {})}
          className={`w-full bg-inputBg border-1.5 border-border rounded-xl py-3 px-4 text-sm text-textPrimary placeholder:text-textSecondary/60 focus:bg-white focus:border-primary focus:shadow-input outline-none transition-all ${
            error ? "border-error focus:border-error focus:shadow-none" : ""
          } ${rightElement ? "pr-12" : ""}`}
          {...props}
        />
        
        {rightElement && (
          <div className="absolute right-4 flex items-center justify-center cursor-pointer text-textSecondary select-none">
            {rightElement}
          </div>
        )}
      </div>
      
      {error && (
        <span className="text-xs font-medium text-error block animate-fadeIn">
          {error}
        </span>
      )}
    </div>
  );
}
