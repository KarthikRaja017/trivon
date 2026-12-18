"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import api from "../../../../../../lib/axios";
import { ErrorState, PageHeader } from "../../../../../../components/ui/primitives";
import { Breadcrumbs } from "../../../../../../components/ui/industrial";
import RoomForm from "../../../../../../components/rooms/RoomForm";
import { apiError, type RoomRow } from "../../../../../../components/residents/types";

export default function EditRoomPage() {
  const { id } = useParams() as { id: string };
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.get(`/rooms/room/${id}`);
      setRoom(res.data.data);
    } catch (e) { setError(apiError(e, "Could not load this room.")); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!room) return <div className="skeleton h-64 w-full" />;

  return (
    <div>
      <Breadcrumbs items={[{ label: "Rooms & beds", href: "/dashboard/rooms" },
        { label: `Room ${room.room_number}`, href: `/dashboard/rooms/${id}` }, { label: "Edit" }]} />
      <PageHeader eyebrow="Rooms & beds" title={`Edit room ${room.room_number}`}
        subtitle="Bed count cannot drop below the number of occupied beds." illustration="rooms" />
      <RoomForm existing={room} />
    </div>
  );
}
