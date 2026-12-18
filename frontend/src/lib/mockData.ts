/**
 * DEMO-ONLY placeholder data. These exist so local demo screens render
 * before the rooms/residents APIs are wired for a property. They are
 * clearly demo values and must never be presented as real residents.
 */
import type { Resident, Room } from "../types";

export interface ActivityItem {
  id: string;
  type: string;
  title: string;
  description: string;
  time: string;
  icon: string;
  color: string;
  message: string;
}

export const mockRooms: Room[] = [
  { id: "demo-room-101", pg_id: "demo", room_number: "101", floor: 1, room_type: "double", total_beds: 2, occupied_beds: 1, monthly_rent: 8500, amenities: ["AC", "Attached bath"], status: "available" },
  { id: "demo-room-102", pg_id: "demo", room_number: "102", floor: 1, room_type: "triple", total_beds: 3, occupied_beds: 3, monthly_rent: 6500, amenities: ["Fan"], status: "fully_occupied" },
  { id: "demo-room-201", pg_id: "demo", room_number: "201", floor: 2, room_type: "single", total_beds: 1, occupied_beds: 0, monthly_rent: 12000, amenities: ["AC", "Balcony"], status: "available" },
];

export const mockResidents: Resident[] = [];
