"use client";

/** Floor-wise visual bed map: room cards with coloured bed chips. */
import React from "react";
import Link from "next/link";
import { titleCase } from "../../lib/format";
import { StatusPill } from "../ui/industrial";
import type { BedState, RoomRow } from "../residents/types";

export const BED_STATE_STYLE: Record<BedState, string> = {
  occupied: "border-violet2-100 bg-violet2-50 text-violet2-600",
  vacant: "border-green2-100 bg-green2-50 text-green2-600",
  on_notice: "border-amber2-100 bg-amber2-50 text-amber2-600",
  maintenance: "border-border bg-muted text-textMuted",
};

export function BedChipView({ bed, onClick }: {
  bed: RoomRow["beds"][number];
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="font-display text-sm font-extrabold">Bed {bed.bed_number}</span>
      <span className="block truncate text-[11px] font-semibold">
        {bed.state === "vacant" ? "Vacant"
          : bed.state === "maintenance" ? "Maintenance"
          : bed.resident_name ?? titleCase(bed.state)}
      </span>
      {bed.state === "on_notice" && <span className="block text-[10px] font-bold uppercase">On notice</span>}
    </>
  );
  const cls = `block w-full rounded-xl border px-2.5 py-2 text-left ${BED_STATE_STYLE[bed.state]}`;
  return onClick
    ? <button type="button" className={`${cls} transition-transform hover:-translate-y-0.5`} onClick={onClick}
        title={bed.resident_name ? `${bed.resident_name} — bed ${bed.bed_number}` : `Bed ${bed.bed_number}: ${bed.state}`}>
        {content}</button>
    : <div className={cls}>{content}</div>;
}

export function BedLegend() {
  return (
    <div className="mb-4 flex flex-wrap gap-2 text-xs font-semibold">
      {(Object.keys(BED_STATE_STYLE) as BedState[]).map((state) => (
        <span key={state} className={`rounded-full border px-2.5 py-1 ${BED_STATE_STYLE[state]}`}>
          {titleCase(state)}
        </span>
      ))}
    </div>
  );
}

export function RoomBedCard({ room }: { room: RoomRow }) {
  return (
    <div className="card px-4 py-4">
      <div className="mb-3 flex items-center gap-2">
        <Link href={`/dashboard/rooms/${room.id}`}
          className="font-display text-base font-extrabold text-textPrimary hover:text-primary-700">
          Room {room.room_number}
        </Link>
        <span className="text-xs text-textSecondary">{titleCase(room.room_type)}</span>
        <span className="ml-auto"><StatusPill status={room.status} /></span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {room.beds.map((bed) => (
          bed.resident_id
            ? <Link key={bed.bed_number} href={`/dashboard/residents/${bed.resident_id}`}>
                <BedChipView bed={bed} /></Link>
            : <BedChipView key={bed.bed_number} bed={bed} />
        ))}
      </div>
      <p className="mt-3 text-xs text-textSecondary">
        {room.occupied_beds}/{room.total_beds} beds occupied
        {room.vacant_beds.length > 0 && <> · vacant: {room.vacant_beds.join(", ")}</>}
      </p>
    </div>
  );
}
