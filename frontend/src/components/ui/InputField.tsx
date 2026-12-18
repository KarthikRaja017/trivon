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
        <label htmlFor={name} className="label !mb-0">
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
          className={`input ${error ? "input-error" : ""} ${rightElement ? "pr-12" : ""}`}
          {...props}
        />
        
        {rightElement && (
          <div className="absolute right-4 flex items-center justify-center cursor-pointer text-textSecondary select-none">
            {rightElement}
          </div>
        )}
      </div>
      
      {error && (
        <span className="field-error !mt-0">
          {error}
        </span>
      )}
    </div>
  );
}
