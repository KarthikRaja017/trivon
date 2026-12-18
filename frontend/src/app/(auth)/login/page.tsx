"use client";

import React from "react";
import LoginForm from "../../../components/auth/LoginForm";

export default function LoginPage() {
  return (
    <div className="w-full flex flex-col space-y-6">
      
      {/* Page header and title block */}
      <div className="text-center md:text-left space-y-1">
        <h2 className="text-[28px] font-bold text-textPrimary tracking-tight">
          Welcome back 👋
        </h2>
        <p className="text-[15px] text-textSecondary font-medium">
          Sign in to your Trivon account
        </p>
      </div>

      {/* Mounting strictly typed Login Form */}
      <LoginForm />

    </div>
  );
}
