import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Theme = 'light' | 'dark';

interface ThemeState {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
}

/** Reflect the chosen theme onto <html> so Tailwind's `dark:` variants apply. */
function apply(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
}

const systemDefault: Theme =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';

export const useTheme = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: systemDefault,
      toggle: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        apply(next);
        set({ theme: next });
      },
      setTheme: (theme) => {
        apply(theme);
        set({ theme });
      },
    }),
    {
      name: 'library-theme',
      onRehydrateStorage: () => (state) => {
        // Apply the persisted (or default) theme once the store is ready.
        apply(state?.theme ?? systemDefault);
      },
    },
  ),
);

// Apply immediately on module load to avoid a light→dark flash before React mounts.
if (typeof document !== 'undefined') {
  apply(useTheme.getState().theme);
}
