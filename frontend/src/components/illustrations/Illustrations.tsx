import React from "react";

/**
 * Trivon illustration library — inline SVG, corporate/geometric style.
 * One distinct scene per module; never reuse the same illustration twice
 * on a page. Usage: <Illustration name="food" className="w-40" />
 * or the named exports (FoodIllustration, BillingIllustration, ...).
 */
export type IllustrationName =
  | "landing" | "auth" | "food" | "billing" | "maintenance" | "community"
  | "inventory" | "security" | "staff" | "analytics" | "portfolio"
  | "rooms" | "notifications" | "empty" | "error" | "success" | "search";

const C = {
  saffron: "#FF6B00", saffronSoft: "#FFC794", saffronTint: "#FFF3E8",
  teal: "#0E9594", tealSoft: "#7FD1D0", tealTint: "#E6F7F7",
  violet: "#7C4DFF", violetSoft: "#B79CFF", violetTint: "#F1EBFF",
  blue: "#2563EB", blueSoft: "#93B4F8", blueTint: "#E8F0FE",
  green: "#16A34A", greenSoft: "#86D8A6", greenTint: "#E6F7EC",
  amber: "#F59E0B", amberTint: "#FFF6E0",
  rose: "#E11D48", roseTint: "#FFEDEF",
  ink: "#1F2430", slate: "#5B6472", line: "#E9DCCB", white: "#FFFFFF",
};

type P = { className?: string; title?: string };

function Frame({ tint, children, className, title }: P & { tint: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 240 180" role="img" aria-label={title} className={className} fill="none">
      {title ? <title>{title}</title> : null}
      <path d="M28 168V84a92 72 0 0 1 184 0v84Z" fill={tint} />
      <circle cx="196" cy="42" r="5" fill={C.saffronSoft} />
      <circle cx="40" cy="58" r="4" fill={C.tealSoft} />
      <path d="M24 168h192" stroke={C.line} strokeWidth="3" strokeLinecap="round" />
      {children}
    </svg>
  );
}
const bar = (x: number, y: number, w: number, fill = C.line, h = 7) => (
  <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} />
);
const person = (cx: number, cy: number, skin: string, shirt: string, s = 1) => (
  <g transform={`translate(${cx} ${cy}) scale(${s})`}>
    <circle cx="0" cy="-14" r="10" fill={skin} />
    <path d="M-10-16a10 10 0 0 1 20 0v-2a10 8 0 0 0-20 0Z" fill={C.ink} />
    <path d="M-15 22c0-13 6-20 15-20s15 7 15 20Z" fill={shirt} />
  </g>
);

export function LandingIllustration(p: P) {
  return (
    <Frame tint={C.saffronTint} title={p.title ?? "PG buildings managed with Trivon"} className={p.className}>
      <circle cx="176" cy="58" r="20" fill={C.amber} />
      <rect x="52" y="82" width="42" height="86" rx="6" fill={C.teal} />
      <rect x="100" y="52" width="52" height="116" rx="6" fill={C.white} stroke={C.line} strokeWidth="2" />
      <rect x="158" y="96" width="38" height="72" rx="6" fill={C.violet} />
      {[0, 1, 2, 3].map((r) => [0, 1].map((c) => (
        <rect key={`${r}${c}`} x={110 + c * 22} y={66 + r * 24} width="13" height="13" rx="3"
          fill={r === 1 && c === 0 ? C.saffron : C.blueTint} />
      )))}
      {[0, 1, 2].map((r) => <rect key={r} x="63" y={96 + r * 24} width="20" height="11" rx="3" fill={C.tealTint} />)}
      {[0, 1].map((r) => <rect key={r} x="168" y={110 + r * 24} width="18" height="11" rx="3" fill={C.violetTint} />)}
      <rect x="120" y="140" width="14" height="28" rx="4" fill={C.saffron} />
      <path d="M36 168c14-12 34-16 52-12-14 10-34 14-52 12Z" fill={C.greenSoft} />
      <path d="M204 168c-14-12-34-16-52-12 14 10 34 14 52 12Z" fill={C.green} opacity=".55" />
    </Frame>
  );
}

export function AuthIllustration(p: P) {
  return (
    <Frame tint={C.tealTint} title={p.title ?? "Secure sign in"} className={p.className}>
      <rect x="74" y="34" width="92" height="126" rx="14" fill={C.white} stroke={C.line} strokeWidth="2" />
      <rect x="74" y="34" width="92" height="30" rx="14" fill={C.teal} />
      <circle cx="120" cy="49" r="8" fill={C.white} />
      <path d="M116 49l3 3 5-6" stroke={C.teal} strokeWidth="2.5" strokeLinecap="round" />
      {bar(90, 80, 60)}{bar(90, 96, 44)}
      <rect x="90" y="114" width="60" height="22" rx="11" fill={C.saffron} />
      <circle cx="170" cy="126" r="24" fill={C.amberTint} stroke={C.amber} strokeWidth="2.5" />
      <path d="M162 126v-6a8 8 0 0 1 16 0v6" stroke={C.amber} strokeWidth="3" />
      <rect x="158" y="124" width="24" height="18" rx="4" fill={C.amber} />
      <circle cx="170" cy="132" r="3" fill={C.white} />
      <circle cx="62" cy="120" r="14" fill={C.violetTint} />
      <path d="M56 120l4 4 8-8" stroke={C.violet} strokeWidth="3" strokeLinecap="round" />
    </Frame>
  );
}

export function FoodIllustration(p: P) {
  return (
    <Frame tint={C.amberTint} title={p.title ?? "Mess and food tokens"} className={p.className}>
      <path d="M62 118a58 44 0 0 1 116 0Z" fill={C.saffron} />
      <path d="M62 118a58 44 0 0 1 40-42" stroke={C.saffronSoft} strokeWidth="7" strokeLinecap="round" />
      <circle cx="120" cy="70" r="7" fill={C.ink} />
      <path d="M104 58c-5-7 5-10 0-18M124 58c-5-7 5-10 0-18M144 58c-5-7 5-10 0-18"
        stroke={C.tealSoft} strokeWidth="4" strokeLinecap="round" />
      <rect x="48" y="118" width="144" height="10" rx="5" fill={C.ink} />
      <rect x="66" y="136" width="108" height="22" rx="11" fill={C.white} stroke={C.line} strokeWidth="2" />
      <circle cx="84" cy="147" r="6" fill={C.green} />
      {bar(98, 143, 52, C.line, 8)}
      <circle cx="188" cy="96" r="17" fill={C.teal} />
      <path d="M180 96l6 6 10-11" stroke={C.white} strokeWidth="3.5" strokeLinecap="round" />
    </Frame>
  );
}

export function BillingIllustration(p: P) {
  return (
    <Frame tint={C.greenTint} title={p.title ?? "Rent billing and payments"} className={p.className}>
      <rect x="66" y="30" width="88" height="130" rx="10" fill={C.white} stroke={C.line} strokeWidth="2" />
      <path d="M66 146l11 8 11-8 11 8 11-8 11 8 11-8 11 8v-14H66Z" fill={C.white} />
      <circle cx="110" cy="58" r="17" fill={C.green} />
      <text x="110" y="65" textAnchor="middle" fontSize="19" fontWeight="700" fill={C.white}>₹</text>
      {bar(84, 88, 52)}{bar(84, 102, 38)}{bar(84, 116, 46)}
      <rect x="84" y="132" width="52" height="16" rx="8" fill={C.greenTint} />
      {bar(94, 137, 32, C.greenSoft, 6)}
      <circle cx="172" cy="112" r="30" fill={C.saffron} />
      <circle cx="172" cy="112" r="23" stroke={C.saffronSoft} strokeWidth="3" strokeDasharray="4 5" />
      <text x="172" y="121" textAnchor="middle" fontSize="24" fontWeight="700" fill={C.white}>₹</text>
      <circle cx="58" cy="128" r="13" fill={C.blueTint} />
      <path d="M52 128l4 4 8-8" stroke={C.blue} strokeWidth="3" strokeLinecap="round" />
    </Frame>
  );
}

export function MaintenanceIllustration(p: P) {
  return (
    <Frame tint={C.blueTint} title={p.title ?? "Maintenance requests"} className={p.className}>
      <rect x="58" y="44" width="96" height="112" rx="12" fill={C.white} stroke={C.line} strokeWidth="2" />
      <rect x="58" y="44" width="96" height="26" rx="12" fill={C.blue} />
      {bar(74, 54, 44, C.blueSoft, 7)}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="74" y={84 + i * 24} width="14" height="14" rx="4"
            fill={i < 2 ? C.green : C.white} stroke={i < 2 ? C.green : C.line} strokeWidth="2" />
          {i < 2 && <path d={`M77 ${91 + i * 24}l3 3 5-6`} stroke={C.white} strokeWidth="2.5" strokeLinecap="round" />}
          {bar(96, 88 + i * 24, i === 2 ? 30 : 42)}
        </g>
      ))}
      <g transform="translate(168 116) rotate(24)">
        <path d="M0-34a15 15 0 1 0 12 24l-4-10 9-7-10-3a15 15 0 0 0-7-4Z" fill={C.saffron} />
        <rect x="-6" y="-2" width="12" height="42" rx="6" fill={C.ink} />
      </g>
      <circle cx="186" cy="56" r="15" fill={C.amberTint} />
      <path d="M186 48v9M186 62h.01" stroke={C.amber} strokeWidth="3.5" strokeLinecap="round" />
    </Frame>
  );
}

export function CommunityIllustration(p: P) {
  return (
    <Frame tint={C.violetTint} title={p.title ?? "Residents and community"} className={p.className}>
      <circle cx="120" cy="86" r="52" fill={C.white} opacity=".65" />
      {person(72, 122, "#F2C49B", C.teal)}
      {person(168, 122, "#C68642", C.saffron)}
      {person(120, 104, "#8D5524", C.violet, 1.25)}
      <rect x="46" y="52" width="46" height="26" rx="12" fill={C.white} stroke={C.line} strokeWidth="2" />
      <circle cx="60" cy="65" r="3.5" fill={C.teal} /><circle cx="70" cy="65" r="3.5" fill={C.saffron} /><circle cx="80" cy="65" r="3.5" fill={C.violet} />
      <rect x="150" y="40" width="44" height="26" rx="12" fill={C.green} />
      <path d="M162 53l6 6 11-12" stroke={C.white} strokeWidth="3.5" strokeLinecap="round" />
    </Frame>
  );
}

export function InventoryIllustration(p: P) {
  return (
    <Frame tint={C.tealTint} title={p.title ?? "Inventory and assets"} className={p.className}>
      <path d="M56 92l44-20 44 20v52l-44 20-44-20Z" fill={C.saffronSoft} />
      <path d="M56 92l44 20 44-20M100 112v52" stroke={C.saffron} strokeWidth="3" />
      <path d="M78 82l44 20" stroke={C.white} strokeWidth="6" />
      <path d="M128 118l34-15 34 15v40l-34 15-34-15Z" fill={C.teal} />
      <path d="M128 118l34 15 34-15M162 133v40" stroke={C.tealSoft} strokeWidth="3" />
      <rect x="66" y="40" width="52" height="34" rx="7" fill={C.white} stroke={C.line} strokeWidth="2" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={74 + i * 8} y="48" width={i % 2 ? 2.5 : 4} height="14" fill={C.ink} />)}
      {bar(78, 66, 28, C.line, 5)}
      <circle cx="184" cy="66" r="16" fill={C.violet} />
      <path d="M177 66h14M184 59v14" stroke={C.white} strokeWidth="3.5" strokeLinecap="round" />
    </Frame>
  );
}

export function SecurityIllustration(p: P) {
  return (
    <Frame tint={C.blueTint} title={p.title ?? "Security and access control"} className={p.className}>
      <path d="M120 30l52 18v44c0 36-22 58-52 72-30-14-52-36-52-72V48Z" fill={C.blue} />
      <path d="M120 42l40 14v36c0 28-17 46-40 58-23-12-40-30-40-58V56Z" fill={C.white} opacity=".16" />
      <path d="M96 96l17 17 33-36" stroke={C.white} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="176" cy="128" r="22" fill={C.saffron} />
      <circle cx="176" cy="122" r="6" fill={C.white} />
      <path d="M168 140c2-6 14-6 16 0" stroke={C.white} strokeWidth="4" strokeLinecap="round" />
      <circle cx="58" cy="140" r="14" fill={C.tealTint} />
      <path d="M52 140h12M58 134v12" stroke={C.teal} strokeWidth="3" strokeLinecap="round" opacity=".0" />
      <path d="M52 140l4 4 8-8" stroke={C.teal} strokeWidth="3" strokeLinecap="round" />
    </Frame>
  );
}

export function StaffIllustration(p: P) {
  return (
    <Frame tint={C.saffronTint} title={p.title ?? "Staff management"} className={p.className}>
      <rect x="64" y="34" width="84" height="122" rx="12" fill={C.white} stroke={C.line} strokeWidth="2" />
      <rect x="88" y="24" width="36" height="20" rx="8" fill={C.saffron} />
      {person(106, 84, "#F2C49B", C.teal, 0.95)}
      {bar(82, 118, 48)}{bar(90, 132, 32, C.saffronSoft)}
      <circle cx="172" cy="96" r="30" fill={C.violetTint} stroke={C.violetSoft} strokeWidth="2.5" />
      <path d="M172 78v18l13 8" stroke={C.violet} strokeWidth="4.5" strokeLinecap="round" />
      <rect x="146" y="134" width="56" height="24" rx="12" fill={C.green} />
      <path d="M158 146l5 5 9-10" stroke={C.white} strokeWidth="3.5" strokeLinecap="round" />
      {bar(176, 143, 16, C.greenSoft, 6)}
    </Frame>
  );
}

export function AnalyticsIllustration(p: P) {
  return (
    <Frame tint={C.violetTint} title={p.title ?? "Analytics and insights"} className={p.className}>
      <rect x="48" y="36" width="144" height="118" rx="14" fill={C.white} stroke={C.line} strokeWidth="2" />
      {bar(64, 50, 52, C.violetSoft, 8)}
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={68 + i * 30} y={132 - [34, 52, 44, 70][i]} width="18"
          height={[34, 52, 44, 70][i]} rx="5"
          fill={[C.tealSoft, C.blueSoft, C.saffronSoft, C.violet][i]} />
      ))}
      <path d="M66 104l34-22 30 12 40-34" stroke={C.saffron} strokeWidth="4" strokeLinecap="round" />
      <circle cx="170" cy="60" r="6" fill={C.saffron} stroke={C.white} strokeWidth="2.5" />
      <circle cx="66" cy="104" r="5" fill={C.teal} stroke={C.white} strokeWidth="2.5" />
    </Frame>
  );
}

export function PortfolioIllustration(p: P) {
  return (
    <Frame tint={C.greenTint} title={p.title ?? "Multi-property portfolio"} className={p.className}>
      <path d="M120 140V92M120 92L72 70M120 92l48-22" stroke={C.greenSoft} strokeWidth="4" strokeDasharray="2 7" strokeLinecap="round" />
      <g>
        <rect x="44" y="38" width="56" height="44" rx="10" fill={C.white} stroke={C.line} strokeWidth="2" />
        <rect x="56" y="50" width="20" height="20" rx="5" fill={C.teal} />{bar(82, 54, 12, C.line, 6)}{bar(82, 64, 9, C.line, 6)}
      </g>
      <g>
        <rect x="140" y="38" width="56" height="44" rx="10" fill={C.white} stroke={C.line} strokeWidth="2" />
        <rect x="152" y="50" width="20" height="20" rx="5" fill={C.violet} />{bar(178, 54, 12, C.line, 6)}{bar(178, 64, 9, C.line, 6)}
      </g>
      <circle cx="120" cy="140" r="26" fill={C.saffron} />
      <path d="M106 148v-14l14-9 14 9v14h-9v-9h-10v9Z" fill={C.white} />
    </Frame>
  );
}

export function RoomsIllustration(p: P) {
  return (
    <Frame tint={C.blueTint} title={p.title ?? "Rooms and beds"} className={p.className}>
      <rect x="46" y="52" width="148" height="96" rx="12" fill={C.white} stroke={C.line} strokeWidth="2" />
      <path d="M46 64a12 12 0 0 1 12-12h124a12 12 0 0 1 12 12v14H46Z" fill={C.blue} />
      {bar(62, 61, 46, C.blueSoft, 8)}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={60 + i * 34} y="92" width="26" height="26" rx="7"
            fill={[C.greenTint, C.saffronTint, C.violetTint, C.tealTint][i]} />
          <path d={`M${66 + i * 34} 110v-8h14v8M${66 + i * 34} 106h14`}
            stroke={[C.green, C.saffron, C.violet, C.teal][i]} strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      {bar(60, 130, 70)}{bar(140, 130, 34, C.greenSoft)}
    </Frame>
  );
}

export function NotificationsIllustration(p: P) {
  return (
    <Frame tint={C.amberTint} title={p.title ?? "Notifications"} className={p.className}>
      <path d="M120 44a40 40 0 0 1 40 40c0 26 8 34 14 40H66c6-6 14-14 14-40a40 40 0 0 1 40-40Z" fill={C.amber} />
      <path d="M96 66a28 28 0 0 1 18-16" stroke={C.white} strokeWidth="6" strokeLinecap="round" opacity=".7" />
      <circle cx="120" cy="140" r="11" fill={C.ink} />
      <circle cx="158" cy="52" r="17" fill={C.rose} stroke={C.white} strokeWidth="3" />
      <text x="158" y="58" textAnchor="middle" fontSize="15" fontWeight="700" fill={C.white}>3</text>
      <path d="M52 78a44 44 0 0 1 10-22M188 78a44 44 0 0 0-10-22" stroke={C.tealSoft} strokeWidth="5" strokeLinecap="round" />
    </Frame>
  );
}

export function EmptyIllustration(p: P) {
  return (
    <Frame tint={C.saffronTint} title={p.title ?? "Nothing here yet"} className={p.className}>
      <path d="M62 96h116l-14 56a10 10 0 0 1-10 8H86a10 10 0 0 1-10-8Z" fill={C.white} stroke={C.line} strokeWidth="2.5" />
      <path d="M62 96l20-40h76l20 40" stroke={C.saffronSoft} strokeWidth="5" strokeLinejoin="round" />
      <rect x="98" y="116" width="44" height="10" rx="5" fill={C.line} />
      <circle cx="120" cy="72" r="13" fill={C.tealTint} />
      <path d="M120 65v14M113 72h14" stroke={C.teal} strokeWidth="3.5" strokeLinecap="round" />
    </Frame>
  );
}

export function ErrorIllustration(p: P) {
  return (
    <Frame tint={C.roseTint} title={p.title ?? "Something went wrong"} className={p.className}>
      <path d="M120 40l58 104H62Z" fill={C.amber} strokeLinejoin="round" />
      <path d="M120 40l58 104H120Z" fill={C.saffron} opacity=".55" />
      <rect x="115" y="84" width="10" height="34" rx="5" fill={C.white} />
      <circle cx="120" cy="130" r="6" fill={C.white} />
    </Frame>
  );
}

export function SuccessIllustration(p: P) {
  return (
    <Frame tint={C.greenTint} title={p.title ?? "Done"} className={p.className}>
      <circle cx="120" cy="98" r="52" fill={C.green} />
      <circle cx="120" cy="98" r="52" stroke={C.greenSoft} strokeWidth="4" strokeDasharray="3 9" />
      <path d="M92 99l20 20 38-42" stroke={C.white} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="62" cy="52" r="5" fill={C.saffron} /><circle cx="182" cy="60" r="5" fill={C.violet} />
      <rect x="168" y="128" width="10" height="10" rx="3" fill={C.teal} transform="rotate(20 173 133)" />
      <rect x="56" y="126" width="10" height="10" rx="3" fill={C.amber} transform="rotate(-15 61 131)" />
    </Frame>
  );
}

export function SearchIllustration(p: P) {
  return (
    <Frame tint={C.tealTint} title={p.title ?? "No results"} className={p.className}>
      <circle cx="104" cy="88" r="44" fill={C.white} stroke={C.teal} strokeWidth="9" />
      <path d="M82 76a28 28 0 0 1 18-15" stroke={C.tealSoft} strokeWidth="7" strokeLinecap="round" />
      <path d="M138 122l34 34" stroke={C.ink} strokeWidth="13" strokeLinecap="round" />
      <circle cx="104" cy="88" r="5" fill={C.saffron} />
      <circle cx="84" cy="100" r="4" fill={C.violetSoft} /><circle cx="124" cy="100" r="4" fill={C.amber} />
    </Frame>
  );
}

const MAP: Record<IllustrationName, (p: P) => React.ReactElement> = {
  landing: LandingIllustration, auth: AuthIllustration, food: FoodIllustration,
  billing: BillingIllustration, maintenance: MaintenanceIllustration,
  community: CommunityIllustration, inventory: InventoryIllustration,
  security: SecurityIllustration, staff: StaffIllustration,
  analytics: AnalyticsIllustration, portfolio: PortfolioIllustration,
  rooms: RoomsIllustration, notifications: NotificationsIllustration,
  empty: EmptyIllustration, error: ErrorIllustration,
  success: SuccessIllustration, search: SearchIllustration,
};

export function Illustration({ name, ...p }: P & { name: IllustrationName }) {
  const Cmp = MAP[name];
  return <Cmp {...p} />;
}
export default Illustration;
