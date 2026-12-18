"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Read the synced cookie directly in the browser after mount!
    // This is 100% hydration-safe and runs instantly upon mounting.
    const getCookie = (name: string) => {
      if (typeof window === "undefined") return null;
      const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]*)"));
      return match ? match[2] : null;
    };

    const token = getCookie("trivon_access_token");

    if (token) {
      router.replace("/dashboard");
    } else {
      router.replace("/login");
    }
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F0F4FF]">
      <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#4F7CFF]" />
    </div>
  );
}
