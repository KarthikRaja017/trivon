import React from "react";
import { UtensilsCrossed, IndianRupee, BarChart3 } from "lucide-react";
import Logo from "../../components/ui/Logo";
import { Illustration } from "../../components/illustrations/Illustrations";

const FEATURES = [
  { icon: UtensilsCrossed, label: "Smart food token system", chip: "bg-amber2-50 text-amber2-600" },
  { icon: IndianRupee, label: "Rent billing & collections", chip: "bg-green2-50 text-green2-600" },
  { icon: BarChart3, label: "Occupancy & revenue analytics", chip: "bg-violet2-50 text-violet2-600" },
];

/** Light auth shell. Left panel is a warm white/cream brand panel (no dark
 *  surfaces); the form column scrolls internally only if it must, so the
 *  login screen fits one viewport at 1440x900. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh overflow-hidden bg-background font-sans">
      <aside className="relative hidden w-[44%] select-none flex-col justify-between overflow-hidden border-r border-border bg-[linear-gradient(160deg,#FFFFFF_0%,#FFF3E8_55%,#E6F7F7_130%)] p-10 lg:p-12 md:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, #FFC794 1px, transparent 0)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="relative z-10">
          <Logo href="/" />
        </div>

        <div className="relative z-10 my-auto max-w-md">
          <Illustration name="auth" className="mb-6 w-64 max-w-full animate-floatY" />
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-textPrimary">
            Manage your PG <span className="text-primary">the smart way</span>
          </h1>
          <p className="mt-3 text-base leading-relaxed text-textSecondary">
            From food tokens to rent collection — residents, billing,
            maintenance and analytics in one place.
          </p>
          <ul className="mt-7 space-y-3">
            {FEATURES.map(({ icon: Icon, label, chip }, i) => (
              <li key={label} className="reveal flex items-center gap-3" style={{ "--stagger": i } as React.CSSProperties}>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${chip}`}>
                  <Icon size={17} aria-hidden />
                </span>
                <span className="text-[15px] font-medium text-textPrimary">{label}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-textMuted">
          © {new Date().getFullYear()} Trivon Stay by Orynez. Smart PG management platform.
        </p>
      </aside>

      <main className="flex w-full items-center justify-center overflow-y-auto p-5 sm:p-8 md:w-[56%]">
        <div className="flex w-full max-w-[440px] flex-col items-center py-2">
          <div className="mb-5 md:hidden">
            <Logo href="/" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
