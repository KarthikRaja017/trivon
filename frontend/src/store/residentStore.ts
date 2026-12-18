import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Resident, Room } from "../types";
import { mockResidents, mockRooms } from "../lib/mockData";

interface ResidentState {
  residents: Resident[];
  rooms: Room[];
  setResidents: (residents: Resident[]) => void;
  addResident: (payload: any) => Resident;
  updateResident: (id: string, payload: any) => void;
  checkoutResident: (id: string) => void;
  giveNotice: (id: string, noticeDate: string) => void;
  deleteResident: (id: string) => void;
  addRoom: (payload: any) => void;
  updateRoom: (id: string, payload: any) => void;
  deleteRoom: (id: string) => boolean;
}

export const useResidentStore = create<ResidentState>((set, get) => ({
  residents: [],
  rooms: mockRooms,

      setResidents: (residents) => set({ residents }),

      addResident: (payload) => {
        const { residents, rooms } = get();

        // 1. Create User
        const newUserId = `u_${Math.random().toString(36).substr(2, 9)}`;
        const newUser = {
          id: newUserId,
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          role: "resident" as const,
          pg_id: "pg1",
          profile_photo: payload.profile_photo || null,
          is_active: true,
          is_verified: true,
          last_login: null,
          created_at: new Date().toISOString(),
        };

        // 2. Create Profile
        const newProfileId = `rp_${Math.random().toString(36).substr(2, 9)}`;
        const newProfile = {
          id: newProfileId,
          user_id: newUserId,
          pg_id: "pg1",
          room_id: payload.room_id,
          bed_number: payload.bed_number,
          check_in_date: payload.check_in_date,
          check_out_date: null,
          monthly_rent: payload.monthly_rent,
          security_deposit: payload.security_deposit,
          rent_due_date: payload.rent_due_date,
          status: "active" as const,
          notice_date: null,
          notice_period_days: 30,
          purpose_of_stay: payload.purpose_of_stay,
          company_or_college: payload.company_or_college || null,
          permanent_address: payload.permanent_address,
          city_of_origin: payload.city_of_origin,
          state_of_origin: payload.state_of_origin,
          id_proof_type: payload.id_proof_type,
          id_proof_number: payload.id_proof_number,
          emergency_contact_name: payload.emergency_contact_name,
          emergency_contact_phone: payload.emergency_contact_phone,
          emergency_contact_relation: payload.emergency_contact_relation,
          meal_opted: payload.meal_opted,
          breakfast_opted: payload.breakfast_opted,
          lunch_opted: payload.lunch_opted,
          dinner_opted: payload.dinner_opted,
          notes: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        // 3. Construct Room details from payload
        const roomMeta = {
          room_number: payload.room_number || "—",
          floor: payload.floor || 0,
          room_type: payload.room_type || "single",
        };

        const newResident: Resident = {
          user: newUser,
          profile: newProfile,
          room: roomMeta,
          documents: payload.documents || [],
        };

        // 4. Update Rooms Occupancy
        const updatedRooms = rooms.map((r) => {
          if (r.id === payload.room_id) {
            const nextOcc = r.occupied_beds + 1;
            return {
              ...r,
              occupied_beds: nextOcc,
              status: nextOcc >= r.total_beds ? ("fully_occupied" as const) : ("available" as const),
            };
          }
          return r;
        });

        set({
          residents: [newResident, ...residents],
          rooms: updatedRooms,
        });

        return newResident;
      },

      updateResident: (id, payload) => {
        const { residents, rooms } = get();

        const updatedResidents = residents.map((res) => {
          if (res.user.id === id || res.profile.id === id) {
            // Merge profile changes
            const originalRoomId = res.profile.room_id;
            const newRoomId = payload.room_id || originalRoomId;

            // Handle room change inside update if occurred
            let roomMeta = res.room;
            if (newRoomId !== originalRoomId) {
              const roomObj = rooms.find((r) => r.id === newRoomId);
              roomMeta = {
                room_number: roomObj ? roomObj.room_number : "—",
                floor: roomObj ? roomObj.floor : 0,
                room_type: roomObj ? roomObj.room_type : "single",
              };
            }

            return {
              ...res,
              user: {
                ...res.user,
                name: payload.name !== undefined ? payload.name : res.user.name,
                email: payload.email !== undefined ? payload.email : res.user.email,
                phone: payload.phone !== undefined ? payload.phone : res.user.phone,
                profile_photo: payload.profile_photo !== undefined ? payload.profile_photo : res.user.profile_photo,
              },
              profile: {
                ...res.profile,
                room_id: newRoomId,
                bed_number: payload.bed_number !== undefined ? payload.bed_number : res.profile.bed_number,
                monthly_rent: payload.monthly_rent !== undefined ? payload.monthly_rent : res.profile.monthly_rent,
                security_deposit: payload.security_deposit !== undefined ? payload.security_deposit : res.profile.security_deposit,
                rent_due_date: payload.rent_due_date !== undefined ? payload.rent_due_date : res.profile.rent_due_date,
                purpose_of_stay: payload.purpose_of_stay !== undefined ? payload.purpose_of_stay : res.profile.purpose_of_stay,
                company_or_college: payload.company_or_college !== undefined ? payload.company_or_college : res.profile.company_or_college,
                permanent_address: payload.permanent_address !== undefined ? payload.permanent_address : res.profile.permanent_address,
                city_of_origin: payload.city_of_origin !== undefined ? payload.city_of_origin : res.profile.city_of_origin,
                state_of_origin: payload.state_of_origin !== undefined ? payload.state_of_origin : res.profile.state_of_origin,
                id_proof_type: payload.id_proof_type !== undefined ? payload.id_proof_type : res.profile.id_proof_type,
                id_proof_number: payload.id_proof_number !== undefined ? payload.id_proof_number : res.profile.id_proof_number,
                emergency_contact_name: payload.emergency_contact_name !== undefined ? payload.emergency_contact_name : res.profile.emergency_contact_name,
                emergency_contact_phone: payload.emergency_contact_phone !== undefined ? payload.emergency_contact_phone : res.profile.emergency_contact_phone,
                emergency_contact_relation: payload.emergency_contact_relation !== undefined ? payload.emergency_contact_relation : res.profile.emergency_contact_relation,
                meal_opted: payload.meal_opted !== undefined ? payload.meal_opted : res.profile.meal_opted,
                breakfast_opted: payload.breakfast_opted !== undefined ? payload.breakfast_opted : res.profile.breakfast_opted,
                lunch_opted: payload.lunch_opted !== undefined ? payload.lunch_opted : res.profile.lunch_opted,
                dinner_opted: payload.dinner_opted !== undefined ? payload.dinner_opted : res.profile.dinner_opted,
                notes: payload.notes !== undefined ? payload.notes : res.profile.notes,
                updated_at: new Date().toISOString(),
              },
              room: roomMeta,
              documents: payload.documents !== undefined ? payload.documents : res.documents,
            };
          }
          return res;
        });

        // Room shift occupancy adjustments
        let updatedRooms = rooms;
        const targetRes = residents.find((r) => r.user.id === id || r.profile.id === id);
        if (targetRes && payload.room_id && payload.room_id !== targetRes.profile.room_id) {
          updatedRooms = rooms.map((r) => {
            if (r.id === targetRes.profile.room_id) {
              const nextOcc = Math.max(0, r.occupied_beds - 1);
              return { ...r, occupied_beds: nextOcc, status: "available" as const };
            }
            if (r.id === payload.room_id) {
              const nextOcc = r.occupied_beds + 1;
              return {
                ...r,
                occupied_beds: nextOcc,
                status: nextOcc >= r.total_beds ? ("fully_occupied" as const) : ("available" as const),
              };
            }
            return r;
          });
        }

        set({ residents: updatedResidents, rooms: updatedRooms });
      },

      checkoutResident: (id) => {
        const { residents, rooms } = get();
        const targetRes = residents.find((res) => res.user.id === id || res.profile.id === id);
        if (!targetRes) return;

        const updatedResidents = residents.map((res) => {
          if (res.user.id === id || res.profile.id === id) {
            return {
              ...res,
              profile: {
                ...res.profile,
                status: "checked_out" as const,
                check_out_date: new Date().toISOString().split("T")[0],
                updated_at: new Date().toISOString(),
              },
            };
          }
          return res;
        });

        // Decrement room occupied count
        const updatedRooms = rooms.map((r) => {
          if (r.id === targetRes.profile.room_id) {
            const nextOcc = Math.max(0, r.occupied_beds - 1);
            return {
              ...r,
              occupied_beds: nextOcc,
              status: "available" as const,
            };
          }
          return r;
        });

        set({ residents: updatedResidents, rooms: updatedRooms });
      },

      giveNotice: (id, noticeDate) => {
        const { residents } = get();
        const updatedResidents = residents.map((res) => {
          if (res.user.id === id || res.profile.id === id) {
            return {
              ...res,
              profile: {
                ...res.profile,
                status: "notice_period" as const,
                notice_date: noticeDate,
                updated_at: new Date().toISOString(),
              },
            };
          }
          return res;
        });
        set({ residents: updatedResidents });
      },

      deleteResident: (id) => {
        const { residents, rooms } = get();
        const targetRes = residents.find((r) => r.user.id === id || r.profile.id === id);
        if (!targetRes) return;

        let updatedRooms = rooms;
        if (targetRes.profile.status !== "checked_out") {
            updatedRooms = rooms.map((r) => {
              if (r.id === targetRes.profile.room_id) {
                const nextOcc = Math.max(0, r.occupied_beds - 1);
                return { ...r, occupied_beds: nextOcc, status: "available" as const };
              }
              return r;
            });
        }

        const updatedResidents = residents.filter((r) => r.user.id !== id && r.profile.id !== id);
        set({ residents: updatedResidents, rooms: updatedRooms });
      },

      addRoom: (payload) => {
        const { rooms } = get();
        const newRoomId = `r_${Math.random().toString(36).substr(2, 9)}`;
        const newRoom: Room = {
          id: newRoomId,
          pg_id: "pg1",
          room_number: payload.room_number,
          floor: Number(payload.floor),
          room_type: payload.room_type,
          total_beds: Number(payload.total_beds),
          occupied_beds: 0,
          monthly_rent: Number(payload.monthly_rent),
          amenities: payload.amenities || [],
          status: payload.status || "available",
        };
        set({ rooms: [...rooms, newRoom] });
      },

      updateRoom: (id, payload) => {
        const { rooms } = get();
        const updatedRooms = rooms.map((room) => {
          if (room.id === id) {
            const merged = { ...room, ...payload };
            // Ensure numbers
            if (payload.floor !== undefined) merged.floor = Number(payload.floor);
            if (payload.total_beds !== undefined) merged.total_beds = Number(payload.total_beds);
            if (payload.monthly_rent !== undefined) merged.monthly_rent = Number(payload.monthly_rent);
            
            // Auto update status if fully occupied
            if (merged.occupied_beds >= merged.total_beds) {
              merged.status = "fully_occupied";
            } else if (merged.status === "fully_occupied" && merged.occupied_beds < merged.total_beds) {
              merged.status = "available";
            }
            return merged;
          }
          return room;
        });
        set({ rooms: updatedRooms });
      },

      deleteRoom: (id) => {
        const { rooms } = get();
        const targetRoom = rooms.find((r) => r.id === id);
        if (!targetRoom) return false;
        if (targetRoom.occupied_beds > 0) return false;
        
        set({ rooms: rooms.filter((r) => r.id !== id) });
        return true;
      },
    }))
