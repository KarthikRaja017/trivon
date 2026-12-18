"use client";

import { useResidentStore } from "../../store/residentStore";
import { Room } from "../../types";

interface RoomFilters {
  search: string;
  floor: string;
  room_type: string;
  status: string;
}

export function useRooms(filters?: Partial<RoomFilters>) {
  const { rooms, residents, addRoom, updateRoom, deleteRoom } = useResidentStore();

  // 1. Calculate stats dynamically
  const totalRooms = rooms.length;
  const totalBeds = rooms.reduce((acc, r) => acc + r.total_beds, 0);
  const occupiedBeds = rooms.reduce((acc, r) => acc + r.occupied_beds, 0);
  const availableBeds = totalBeds - occupiedBeds;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  
  const maintenanceRooms = rooms.filter((r) => r.status === "maintenance").length;

  const stats = {
    totalRooms,
    totalBeds,
    occupiedBeds,
    availableBeds,
    occupancyRate,
    maintenanceRooms,
  };

  // 2. Filtering logic
  let filteredRooms = [...rooms];

  if (filters) {
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      filteredRooms = filteredRooms.filter((room) =>
        room.room_number.toLowerCase().includes(q)
      );
    }

    if (filters.floor && filters.floor !== "all") {
      filteredRooms = filteredRooms.filter(
        (room) => room.floor.toString() === filters.floor
      );
    }

    if (filters.room_type && filters.room_type !== "all") {
      filteredRooms = filteredRooms.filter(
        (room) => room.room_type === filters.room_type
      );
    }

    if (filters.status && filters.status !== "all") {
      filteredRooms = filteredRooms.filter(
        (room) => room.status === filters.status
      );
    }
  }

  return {
    rooms: filteredRooms,
    stats,
    residents,
    addRoom,
    updateRoom,
    deleteRoom,
  };
}
