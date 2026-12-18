"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Building2, BedDouble, Plus, Home, Upload } from "lucide-react";
import api from "../../../../../lib/axios";
import { usePG } from "../../../../../hooks/usePG";
import RoomFloorGrid from "../../../../../components/rooms/RoomFloorGrid";
import AddRoomModal from "../../../../../components/rooms/AddRoomModal";
import RoomDetailsDrawer from "../../../../../components/rooms/RoomDetailsDrawer";
import BulkUploadModal from "../../../../../components/rooms/BulkUploadModal";
import { Room } from "../../../../../types";

export default function PGLayoutPage() {
  const params = useParams();
  const router = useRouter();
  const pgId = params.pgId as string;
  const { properties } = usePG();
  
  const property = properties.find((p) => p.id === pgId);
  
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modals and Drawers
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [selectedFloorForAdd, setSelectedFloorForAdd] = useState<number>(0);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [roomToEdit, setRoomToEdit] = useState<Room | null>(null);

  const fetchRooms = async () => {
    try {
      const res = await api.get(`/rooms/${pgId}`);
      if (res.data.success) {
        setRooms(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch rooms", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pgId) {
      fetchRooms();
    }
  }, [pgId]);

  if (!property) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <h2 className="text-xl font-extrabold text-textPrimary tracking-tight">Property Not Found</h2>
        <Link href="/dashboard/multi-pg" className="text-primary font-bold mt-2">Go back to Multi-PG</Link>
      </div>
    );
  }

  const handleAddRoom = (floorNum: number) => {
    setRoomToEdit(null);
    setSelectedFloorForAdd(floorNum);
    setIsAddModalOpen(true);
  };

  const handleRoomClick = (room: Room) => {
    setSelectedRoom(room);
    setIsDrawerOpen(true);
  };

  const handleSaveRoom = async (data: any) => {
    try {
      if (roomToEdit) {
        await api.put(`/rooms/${pgId}/${roomToEdit.id}`, data);
      } else {
        await api.post(`/rooms/${pgId}`, data);
      }
      await fetchRooms();
      setIsAddModalOpen(false);
      setIsDrawerOpen(false);
      setRoomToEdit(null);
    } catch (err) {
      console.error("Failed to save room", err);
      alert("Failed to save room.");
    }
  };

  const handleDeleteRoom = async () => {
    if (!selectedRoom) return;
    try {
      await api.delete(`/rooms/${pgId}/${selectedRoom.id}`);
      await fetchRooms();
      setIsDrawerOpen(false);
      setSelectedRoom(null);
    } catch (err: any) {
      console.error("Delete failed", err);
      alert(err.response?.data?.message || "Cannot delete room.");
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!selectedRoom) return;
    try {
      await api.put(`/rooms/${pgId}/${selectedRoom.id}`, { status });
      await fetchRooms();
    } catch (err) {
      console.error("Status update failed", err);
    }
  };

  const handleBedCountChange = async (newTotalBeds: number) => {
    if (!selectedRoom) return;
    try {
      await api.put(`/rooms/${pgId}/${selectedRoom.id}`, { total_beds: newTotalBeds });
      await fetchRooms();
      setSelectedRoom(prev => prev ? { ...prev, total_beds: newTotalBeds } : null);
    } catch (err) {
      console.error("Failed to update bed count", err);
      alert("Failed to update bed count.");
    }
  };

  return (
    <div className="space-y-6 md:space-y-8 select-none max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.push("/dashboard/multi-pg")}
            className="w-10 h-10 bg-white border border-border rounded-xl flex items-center justify-center text-textSecondary hover:text-primary hover:border-primary/40 transition-colors outline-none"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-textPrimary tracking-tight">
              {property.name} Layout
            </h1>
            <p className="text-xs text-textSecondary font-semibold mt-0.5">
              Manage floors, rooms, and bed configurations for this property.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsBulkUploadOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-border rounded-xl text-xs font-bold uppercase tracking-wider text-textSecondary hover:text-primary hover:border-primary/40 transition-colors outline-none"
          >
            <Upload size={14} />
            Bulk Upload
          </button>
          <button
            onClick={() => handleAddRoom(0)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#1C3FAA] hover:bg-[#1534A0] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors outline-none"
          >
            <Plus size={14} />
            Add Room
          </button>
        </div>
      </div>

      {/* Property Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 bg-[#EEF2FF] text-[#4F7CFF] rounded-xl flex items-center justify-center">
            <Building2 size={24} />
          </div>
          <div>
            <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1">Total Floors</p>
            <p className="text-2xl font-black text-textPrimary tracking-tight">{property.total_floors}</p>
          </div>
        </div>
        <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 bg-[#EDFDF3] text-[#34C759] rounded-xl flex items-center justify-center">
            <Home size={24} />
          </div>
          <div>
            <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1">Total Rooms</p>
            <p className="text-2xl font-black text-textPrimary tracking-tight">{rooms.length}</p>
          </div>
        </div>
        <div className="bg-white border border-border rounded-2xl p-4 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 bg-[#FFF8ED] text-[#FFB800] rounded-xl flex items-center justify-center">
            <BedDouble size={24} />
          </div>
          <div>
            <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1">Total Beds</p>
            <p className="text-2xl font-black text-textPrimary tracking-tight">
              {rooms.reduce((acc, r) => acc + (r.total_beds || 0), 0)}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
        </div>
      ) : (
        <RoomFloorGrid 
          rooms={rooms} 
          residents={[]} // We can keep residents empty for now since we just manage layout here, or fetch them if needed
          totalFloors={property.total_floors}
          onRoomClick={handleRoomClick}
          onAddRoom={handleAddRoom}
        />
      )}

      {/* Add / Edit Room Modal */}
      <AddRoomModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setRoomToEdit(null);
        }}
        roomToEdit={roomToEdit}
        defaultFloor={selectedFloorForAdd}
        onSave={handleSaveRoom}
      />

      {/* Bulk Upload Modal */}
      <BulkUploadModal
        isOpen={isBulkUploadOpen}
        pgId={pgId}
        pgName={property.name}
        totalFloors={property.total_floors}
        onClose={() => setIsBulkUploadOpen(false)}
        onSuccess={() => {
          fetchRooms();
        }}
      />

      {/* Room Details Drawer */}
      <RoomDetailsDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedRoom(null);
        }}
        room={selectedRoom}
        residents={[]} // Mocked empty
        onEdit={() => {
          setRoomToEdit(selectedRoom);
          setIsAddModalOpen(true);
        }}
        onDelete={handleDeleteRoom}
        onStatusChange={handleStatusChange}
        onBedCountChange={handleBedCountChange}
      />
    </div>
  );
}
