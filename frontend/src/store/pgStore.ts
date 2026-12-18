import { create } from "zustand";
import { PGProperty } from "../types";

interface PGState {
  currentPG: PGProperty | null;
  setPG: (pg: PGProperty) => void;
  clearPG: () => void;
}

const getLocalStorageItem = (key: string): string | null => {
  if (typeof window !== "undefined") {
    return localStorage.getItem(key);
  }
  return null;
};

const setLocalStorageItem = (key: string, value: string | null) => {
  if (typeof window !== "undefined") {
    if (value) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  }
};

const getInitialPG = (): PGProperty | null => {
  const pgStr = getLocalStorageItem("trivon_current_pg");
  if (pgStr) {
    try {
      return JSON.parse(pgStr);
    } catch {
      return null;
    }
  }
  return null;
};

export const usePGStore = create<PGState>((set) => ({
  currentPG: getInitialPG(),

  setPG: (pg) => {
    setLocalStorageItem("trivon_current_pg", JSON.stringify(pg));
    set({ currentPG: pg });
  },

  clearPG: () => {
    setLocalStorageItem("trivon_current_pg", null);
    set({ currentPG: null });
  },
}));
