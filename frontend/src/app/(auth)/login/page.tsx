import React from "react";
import LoginForm from "../../../components/auth/LoginForm";

export default function LoginPage() {
  return (
    <div className="reveal flex w-full flex-col space-y-5">
      <div className="space-y-1 text-center md:text-left">
        <p className="eyebrow">Trivon Stay</p>
        <h2 className="font-display text-[28px] font-bold tracking-tight text-textPrimary">
          Welcome back
        </h2>
        <p className="text-[15px] font-medium text-textSecondary">
          Sign in to your Trivon account
        </p>
      </div>
      <LoginForm />
    </div>
  );
}
