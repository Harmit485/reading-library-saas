import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIState {
  /** User's desktop preference: collapse the sidebar to icons only. */
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}

export const useUI = create<UIState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
    }),
    { name: 'library-ui' },
  ),
);
