import React from "react";
import Link from "next/link";

/**
 * Trivon Stay lockup: supplied mark (/head.png, transparent) + live text
 * on white. No dark tile — the supplied wordmark in /logo.png is navy on
 * white, so the mark + Outfit text reads cleanly on light surfaces.
 */
export default function Logo({
  href = "/",
  compact = false,
  className = "",
}: {
  href?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const inner = (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/head.png" alt="" aria-hidden className="h-10 w-10 object-contain shrink-0" />
      {!compact && (
        <span className="leading-none text-left">
          <span className="block font-display text-[21px] font-bold tracking-tight text-textPrimary">
            Trivon <span className="text-primary">Stay</span>
          </span>
          <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[0.28em] text-textMuted">
            by Orynez
          </span>
        </span>
      )}
    </span>
  );
  return href ? (
    <Link href={href} aria-label="Trivon Stay home" className="inline-flex rounded-xl">
      {inner}
    </Link>
  ) : (
    inner
  );
}
