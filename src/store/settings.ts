import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type LightMode = 'day' | 'night';
export type Quality = 'high' | 'low';
export type SideTab = 'room' | 'items' | 'lights' | 'designs';

/** Ajustes de la vista. No son parte del proyecto ni del deshacer; se recuerdan en este navegador. */
interface Settings {
  light: LightMode;
  /** Luz del plafón del ventilador. */
  lampOn: boolean;
  ledsOn: boolean;
  quality: Quality;
  showCeiling: boolean;
  fanOn: boolean;
  doorOpen: boolean;
  /** Pestaña abierta en el panel lateral. */
  tab: SideTab;
  set: (patch: Partial<Omit<Settings, 'set'>>) => void;
}

const isMobile =
  typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      light: 'night',
      lampOn: false,
      ledsOn: true,
      quality: isMobile ? 'low' : 'high',
      showCeiling: true,
      fanOn: false,
      doorOpen: false,
      tab: 'room',
      set: (patch) => set(patch),
    }),
    {
      name: 'planificador-ajustes',
      version: 1,
      // v0 tenía light = 'day' | 'night' | 'led' (noche = plafón encendido)
      migrate: (old) => {
        const o = (old ?? {}) as Record<string, unknown>;
        const light = o.light === 'day' ? 'day' : 'night';
        return { ...o, light, lampOn: o.light === 'night', ledsOn: true };
      },
      partialize: (s) => ({
        light: s.light,
        lampOn: s.lampOn,
        ledsOn: s.ledsOn,
        quality: s.quality,
        showCeiling: s.showCeiling,
        fanOn: s.fanOn,
        doorOpen: s.doorOpen,
        tab: s.tab,
      }),
    },
  ),
);
