"use client";

import React from "react";
import { PageHeader } from "../../../../../components/ui/primitives";
import { Breadcrumbs } from "../../../../../components/ui/industrial";
import RoomForm from "../../../../../components/rooms/RoomForm";

export default function NewRoomPage() {
  return (
    <div>
      <Breadcrumbs items={[{ label: "Rooms & beds", href: "/dashboard/rooms" }, { label: "Add room" }]} />
      <PageHeader eyebrow="Rooms & beds" title="Add room"
        subtitle="Beds are created vacant and ready to allot." illustration="rooms" />
      <RoomForm />
    </div>
  );
}
