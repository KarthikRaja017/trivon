import React from "react";
import Link from "next/link";
import Logo from "../ui/Logo";
import { MODULES } from "./data";

export default function SiteFooter({ signedIn }: { signedIn: boolean }) {
  const colTitle = "text-[11px] font-bold uppercase tracking-[0.14em] text-textMuted";
  const link = "text-sm font-medium text-textSecondary transition-colors hover:text-primary-700";

  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo href="/" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-textSecondary">
            Smart PG management for Indian co-living — residents, food tokens,
            billing, maintenance, inventory, staff and analytics in one platform.
          </p>
          <p className="mt-4 text-xs text-textMuted">
            © {new Date().getFullYear()} Trivon Stay by Orynez.
          </p>
        </div>

        <nav aria-label="Product">
          <h2 className={colTitle}>Product</h2>
          <ul className="mt-4 space-y-2.5">
            <li><Link className={link} href="/modules">All modules</Link></li>
            <li><Link className={link} href="/how-it-works">How it works</Link></li>
            <li><Link className={link} href="/pricing">Pricing</Link></li>
            <li><Link className={link} href="/faq">FAQ</Link></li>
            <li><Link className={link} href="/contact">Contact &amp; demo</Link></li>
          </ul>
        </nav>

        <nav aria-label="Modules">
          <h2 className={colTitle}>Modules</h2>
          <ul className="mt-4 space-y-2.5">
            {MODULES.slice(0, 5).map((m) => (
              <li key={m.slug}>
                <Link className={link} href={`/modules/${m.slug}`}>{m.name}</Link>
              </li>
            ))}
            <li><Link className={`${link} font-bold text-primary-700`} href="/modules">View all 9 →</Link></li>
          </ul>
        </nav>

        <nav aria-label="Account">
          <h2 className={colTitle}>Get started</h2>
          <ul className="mt-4 space-y-2.5">
            {signedIn ? (
              <li><Link className={link} href="/dashboard">Open dashboard</Link></li>
            ) : (
              <>
                <li><Link className={link} href="/register">Start 30-day free trial</Link></li>
                <li><Link className={link} href="/login">Sign in</Link></li>
              </>
            )}
            <li><Link className={link} href="/pricing">Compare plans</Link></li>
            <li>
              <a className={link} href="mailto:contact@orynez.com">contact@orynez.com</a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
