import React from "react";
import RegisterForm from "../../../components/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <div className="reveal flex w-full flex-col space-y-5">
      <div className="space-y-1 text-center md:text-left">
        <p className="eyebrow">30-day free trial</p>
        <h2 className="font-display text-[28px] font-bold tracking-tight text-textPrimary">
          Create your PG owner account
        </h2>
        <p className="text-[15px] font-medium text-textSecondary">
          Start managing your paying-guest property with Trivon
        </p>
      </div>
      <RegisterForm />
    </div>
  );
}
