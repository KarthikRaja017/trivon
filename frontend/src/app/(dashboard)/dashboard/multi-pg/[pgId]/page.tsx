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
  const { properties, isLoading: propertiesLoading } = usePG();
  
  const property = properties.find((p) => p.id === pgId);
  
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  
  // Modals and Drawers
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [selectedFloorForAdd, setSelectedFloorForAdd] = useState<number>(0);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [roomToEdit, setRoomToEdit] = useState<Room | null>(null);

  const fetchRooms = async () => {
    setLoadError(null);
    try {
      const res = await api.get(`/rooms/${pgId}`);
      if (res.data.success) {
        setRooms(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch rooms", err);
      setLoadError("Rooms for this property could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pgId) {
      fetchRooms();
    }
  }, [pgId]);

  if (propertiesLoading) {
    return (
      <div className="space-y-6 animate-pulse max-w-5xl mx-auto" aria-label="Loading property">
        <div className="h-16 rounded-2xl bg-white border border-slate-200" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center gap-2 bg-white border border-slate-200 rounded-2xl p-8 max-w-xl mx-auto">
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Property Not Found</h2>
        <p className="text-sm text-slate-600">This property may have been removed, or the link is incorrect.</p>
        <Link href="/dashboard/multi-pg" className="mt-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl">
          Back to Multi-PG Portfolio
        </Link>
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
    <div className="space-y-6 md:space-y-8 select-none max-w-5xl mx-auto pb-12">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-500">
        <Link href="/dashboard" className="hover:text-orange-600">Dashboard</Link>
        <span className="mx-1.5">/</span>
        <Link href="/dashboard/multi-pg" className="hover:text-orange-600">Multi-PG Portfolio</Link>
        <span className="mx-1.5">/</span>
        <span className="text-slate-800">{property.name}</span>
      </nav>
      {loadError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
          <p className="text-xs font-bold text-red-700">{loadError}</p>
          <button type="button" onClick={fetchRooms}
            className="shrink-0 bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl">
            Retry
          </button>
        </div>
      )}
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
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors outline-none"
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
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-pulse" aria-label="Loading rooms">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : rooms.length === 0 && !loadError ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center space-y-3">
          <BedDouble size={32} className="mx-auto text-slate-300" />
          <p className="font-bold text-slate-900">No rooms yet for {property.name}</p>
          <p className="text-sm text-slate-500">Add your first room to start assigning beds to residents.</p>
          <button type="button" onClick={() => handleAddRoom(0)}
            className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl">
            <Plus size={14} /> Add Room
          </button>
        </div>
      ) : (
        <RoomFloorGrid 
          rooms={rooms} 
          residents={[]} // Layout view only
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
        residents={[]} // Layout view only; resident assignment is on the Residents page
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
