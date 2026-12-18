"use client";

import React from "react";
import RegisterForm from "../../../components/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <div className="w-full flex flex-col space-y-6">
      
      {/* Page header and title block */}
      <div className="text-center md:text-left space-y-1">
        <h2 className="text-[28px] font-bold text-textPrimary tracking-tight">
          Create PG Owner Account 🚀
        </h2>
        <p className="text-[15px] text-textSecondary font-medium">
          Start managing your Paying Guest space with Trivon
        </p>
      </div>

      {/* Mounting strictly typed progressive Register Form */}
      <RegisterForm />

    </div>
  );
}
