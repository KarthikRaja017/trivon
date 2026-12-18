"use client";

import React from "react";

interface FloorOccupancy {
  floor: string;
  total: number;
  occupied: number;
}

interface OccupancyCardProps {
  floors: FloorOccupancy[];
}

export default function OccupancyCard({ floors }: OccupancyCardProps) {
  // Aggregate total occupancy values
  const totalBeds = floors.reduce((acc, curr) => acc + curr.total, 0);
  const occupiedBeds = floors.reduce((acc, curr) => acc + curr.occupied, 0);
  const occupancyPercent = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  return (
    <div className="bg-white p-5 rounded-card border border-border/80 shadow-card select-none flex flex-col justify-between min-h-[300px]">
      
      {/* Title Header */}
      <div>
        <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
          Occupancy by Floor
        </h4>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
          Live bed capacity status
        </p>
      </div>

      {/* Floors Listings grid */}
      <div className="space-y-4 my-5">
        {floors.map((floorItem, idx) => {
          const percent = floorItem.total > 0 ? (floorItem.occupied / floorItem.total) * 100 : 0;
          
          return (
            <div key={idx} className="flex items-center justify-between gap-4 font-medium text-xs">
              {/* Floor Label */}
              <span className="w-14 text-textPrimary font-semibold shrink-0">
                {floorItem.floor}
              </span>

              {/* Progress bar container */}
              <div className="flex-1 h-2 bg-hoverBg rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${percent}%` }}
                />
              </div>

              {/* Capacity text */}
              <span className="w-8 text-right text-textSecondary font-bold">
                {floorItem.occupied}/{floorItem.total}
              </span>
            </div>
          );
        })}
      </div>

      {/* Aggregate bottom summary block */}
      <div className="pt-4 border-t border-border/60">
        <div className="flex justify-between items-center text-xs font-bold text-textPrimary">
          <span>{occupiedBeds} of {totalBeds} beds occupied</span>
          <span className="text-primary">{occupancyPercent}% Capacity</span>
        </div>

        {/* Compound dual color bar */}
        <div className="w-full h-1.5 bg-hoverBg rounded-full overflow-hidden mt-2 flex">
          <div 
            className="h-full bg-success transition-all duration-500" 
            style={{ width: `${occupancyPercent}%` }} 
          />
          <div 
            className="h-full bg-primary/20" 
            style={{ width: `${100 - occupancyPercent}%` }} 
          />
        </div>
      </div>

    </div>
  );
}
