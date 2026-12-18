'use client';

import React from 'react';
import { Room, Resident } from '../../types';
import RoomStatusBadge from './RoomStatusBadge';
import { Layers, Bed, Users, Info, Plus } from 'lucide-react';
import Link from 'next/link';

interface RoomFloorGridProps {
  rooms: Room[];
  residents: Resident[];
  totalFloors: number;
  onRoomClick: (room: Room) => void;
  onAddRoom: (floor: number) => void;
}

export default function RoomFloorGrid({
  rooms,
  residents,
  totalFloors,
  onRoomClick,
  onAddRoom,
}: RoomFloorGridProps) {
  // Group rooms by floor
  const floorsMap = rooms.reduce(
    (acc, room) => {
      const floorKey = room.floor;
      if (!acc[floorKey]) {
        acc[floorKey] = [];
      }
      acc[floorKey].push(room);
      return acc;
    },
    {} as Record<number, Room[]>,
  );

  // Generate array of all floors based on totalFloors (1 to totalFloors). Also include 0 (Ground) if there are rooms in 0, or by default.
  // Actually, we can just use 0 as Ground Floor, 1 as 1st floor, etc. So if total_floors is 3, floors are 0, 1, 2.
  const floorIndices = Array.from({ length: totalFloors }, (_, i) => i);

  // Add any floors that have rooms but aren't in the range (just in case)
  Object.keys(floorsMap)
    .map(Number)
    .forEach((f) => {
      if (!floorIndices.includes(f)) floorIndices.push(f);
    });

  const sortedFloors = floorIndices.sort((a, b) => a - b);

  return (
    <div className="space-y-8 select-none">
      {sortedFloors.map((floorNum) => {
        const floorRooms = (floorsMap[floorNum] || []).sort((a, b) =>
          a.room_number.localeCompare(b.room_number, undefined, {
            numeric: true,
          }),
        );
        const floorLabel =
          floorNum === 0 ? 'Ground Floor' : `Floor ${floorNum}`;

        return (
          <div key={floorNum} className="space-y-4 text-left">
            {/* Floor Header Label */}
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <div className="flex items-center gap-2">
                <Layers size={16} className="text-primary stroke-[2.5]" />
                <h3 className="text-[13px] font-extrabold text-textPrimary uppercase tracking-wider">
                  {floorLabel}
                </h3>
                <span className="bg-primary/8 text-primary rounded-full px-2.5 py-0.5 text-[10px] font-extrabold">
                  {floorRooms.length}{' '}
                  {floorRooms.length === 1 ? 'Room' : 'Rooms'}
                </span>
              </div>
              <button
                onClick={() => onAddRoom(floorNum)}
                className="text-[10px] font-extrabold text-white bg-primary hover:bg-primary/90 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors">
                <Plus size={12} strokeWidth={3} />
                Add Room
              </button>
            </div>

            {/* Rooms Cards Grid */}
            {floorRooms.length === 0 ? (
              <button
                onClick={() => onAddRoom(floorNum)}
                className="w-full bg-[#F8F9FC] border-2 border-dashed border-border/80 hover:border-primary/40 hover:bg-primary/5 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 transition-all outline-none group"
              >
                <div className="w-12 h-12 rounded-xl bg-white border border-border flex items-center justify-center text-textSecondary group-hover:text-primary group-hover:scale-105 transition-all shadow-sm">
                  <Plus size={20} strokeWidth={2.5} />
                </div>
                <div className="text-center">
                  <span className="block text-sm font-extrabold text-textPrimary tracking-tight group-hover:text-primary transition-colors">
                    Empty Floor
                  </span>
                  <span className="block text-[11px] font-bold text-textSecondary mt-0.5">
                    Click to add the first room to this floor
                  </span>
                </div>
              </button>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {floorRooms.map((room) => {
                  const occupants = residents.filter(
                    (res) => res.profile.room_id === room.id,
                  );
                  const bedLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

                  // Calculate occupancy percentage
                  const occupancyPct =
                    room.total_beds > 0
                      ? Math.round((room.occupied_beds / room.total_beds) * 100)
                      : 0;

                  return (
                    <div
                      key={room.id}
                      onClick={() => onRoomClick(room)}
                      className="bg-white border border-border hover:border-primary/20 rounded-2xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between text-left space-y-4 group select-none">
                      {/* Header */}
                      <div className="flex justify-between items-start gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-extrabold text-textPrimary tracking-tight group-hover:text-primary transition-colors">
                              Room {room.room_number}
                            </span>
                            <span className="text-[10px] text-textSecondary font-bold bg-hoverBg px-2 py-0.5 rounded-md capitalize">
                              {room.room_type}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-primary">
                            ₹{room.monthly_rent.toLocaleString('en-IN')} / month
                          </span>
                        </div>
                        <RoomStatusBadge status={room.status as any} />
                      </div>

                      {/* Bed Map Visualizer */}
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-[10px] font-bold text-textSecondary">
                          <span>Bed Map & Allocation</span>
                          <span>
                            {room.occupied_beds} / {room.total_beds} Occupied
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {Array.from({ length: room.total_beds }).map(
                            (_, idx) => {
                              const letter = bedLetters[idx] || `${idx + 1}`;
                              const occ = occupants.find(
                                (r) =>
                                  r.profile.bed_number.toUpperCase() === letter,
                              );
                              const isOccupied = !!occ;

                              return (
                                <div
                                  key={letter}
                                  className="relative group/bed"
                                  onClick={(e) => {
                                    // Stop propagation so we don't open drawer when clicking a link
                                    if (!isOccupied) e.stopPropagation();
                                  }}>
                                  {isOccupied && occ ? (
                                    // Occupied initials circle
                                    <div
                                      title={`Bed ${letter}: ${occ.user.name}`}
                                      className="w-8 h-8 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-extrabold text-[10px] shadow-2xs select-none">
                                      {occ.user.name
                                        .split(' ')
                                        .map((n) => n[0])
                                        .join('')
                                        .slice(0, 2)
                                        .toUpperCase()}
                                    </div>
                                  ) : // Empty dashed circle
                                  room.status === 'available' ? (
                                    <Link
                                      href={`/dashboard/residents/add?room_id=${room.id}&bed_number=${letter}`}
                                      title={`Bed ${letter}: Vacant (Click to onboard)`}
                                      className="w-8 h-8 rounded-lg bg-white text-textSecondary/60 hover:text-success border border-dashed border-border hover:border-success/30 hover:bg-success/5 flex items-center justify-center font-bold text-[10px] shadow-2xs transition-all select-none">
                                      {letter}+
                                    </Link>
                                  ) : (
                                    <div
                                      title={`Bed ${letter}: Locked`}
                                      className="w-8 h-8 rounded-lg bg-hoverBg text-textMuted border border-dashed border-border flex items-center justify-center font-bold text-[10px] select-none">
                                      {letter}
                                    </div>
                                  )}
                                </div>
                              );
                            },
                          )}
                        </div>
                      </div>

                      {/* Progress indicator */}
                      <div className="space-y-1">
                        <div className="h-1.5 w-full bg-hoverBg rounded-full overflow-hidden shrink-0">
                          <div
                            className={`h-full rounded-full transition-all duration-350 ${
                              occupancyPct >= 100
                                ? 'bg-[#FF8C42]'
                                : occupancyPct > 0
                                  ? 'bg-primary'
                                  : 'bg-transparent'
                            }`}
                            style={{ width: `${occupancyPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
