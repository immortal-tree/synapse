import { create } from "zustand";

interface SpaceStore {
  hoveredId: string | null;
  selectedId: string | null;
  activeClusterIds: Set<string> | null; // null = all clusters visible
  searchQuery: string;
  uploadModalOpen: boolean;

  setHovered: (id: string | null) => void;
  setSelected: (id: string | null) => void;
  toggleCluster: (id: string, allClusterIds: string[]) => void;
  setSearchQuery: (q: string) => void;
  setUploadModalOpen: (open: boolean) => void;
}

export const useSpaceStore = create<SpaceStore>((set, get) => ({
  hoveredId: null,
  selectedId: null,
  activeClusterIds: null,
  searchQuery: "",
  uploadModalOpen: false,

  setHovered: (id) => set({ hoveredId: id }),
  setSelected: (id) => set({ selectedId: id }),

  toggleCluster: (id, allClusterIds) => {
    const current = get().activeClusterIds ?? new Set(allClusterIds);
    const next = new Set(current);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    // if everything is selected again, collapse back to "all" (null)
    set({ activeClusterIds: next.size === allClusterIds.length ? null : next });
  },

  setSearchQuery: (q) => set({ searchQuery: q }),
  setUploadModalOpen: (open) => set({ uploadModalOpen: open }),
}));
