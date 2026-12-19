import { create } from 'zustand';

const PROFILE_STORAGE_KEY = 'bugversity_mitaoe_profile_v1';
const ENERGY_PER_WINDOW = 11; // 60 windows * 11 = 660 J lights the whole MIT AOE skyline

function loadSavedProfile() {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { name: '', branch: 'Computer Engineering', year: 'TE' };
    const parsed = JSON.parse(raw);
    return {
      name: typeof parsed?.name === 'string' ? parsed.name : '',
      branch: typeof parsed?.branch === 'string' && parsed.branch ? parsed.branch : 'Computer Engineering',
      year: typeof parsed?.year === 'string' && parsed.year ? parsed.year : 'TE',
    };
  } catch {
    return { name: '', branch: 'Computer Engineering', year: 'TE' };
  }
}

function saveProfile(profile) {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors safely in restricted contexts
  }
}

/**
 * Global Zustand store for BugVersity: MIT AOE Edition.
 * Stage 2 adds live Rage Engine metrics, Campus Power progression,
 * fireworks queue, and debug panel toggle.
 */
export const useStore = create((set) => ({
  // Student personalisation
  profile: loadSavedProfile(),

  // Intro & navigation
  started: false,
  activeLocation: 'overview',
  cameraCommandId: 0,
  dockCollapsed: false,
  isFlying: false,

  // Debug panel toggle (key: D or `)
  debugOpen: false,

  // Live rage engine metrics
  rageLevel: 0,
  totalRageEnergy: 0,
  micLevel: 0,
  micStatus: 'idle', // 'idle' | 'active' | 'fallback'
  lastSignal: 'Calm',
  signals: {
    rageClicks: 0,
    cursorShakes: 0,
    keyMashes: 0,
    tabBlurs: 0,
    rapidMoves: 0,
  },

  // Campus power system (starts completely dark)
  totalWindows: 60,
  litWindows: 0,
  powerProgress: 0, // 0..1
  fireworksTriggered: 0,
  fireworkQueueId: 0,
  nextFireworkAt: 90,

  // Active playable level (null when roaming campus)
  activeLevel: null,
  completedLevels: [],

  // Navigation & profile actions
  setProfile: (partial) =>
    set((state) => {
      const next = { ...state.profile, ...partial };
      saveProfile(next);
      return { profile: next };
    }),

  startExperience: (profileOverride) =>
    set((state) => {
      const nextProfile = profileOverride
        ? {
            name: String(profileOverride.name || '').trim() || 'Student',
            branch: profileOverride.branch || state.profile.branch,
            year: profileOverride.year || state.profile.year,
          }
        : {
            ...state.profile,
            name: state.profile.name.trim() || 'Student',
          };
      saveProfile(nextProfile);
      return {
        profile: nextProfile,
        started: true,
        activeLocation: 'overview',
        cameraCommandId: state.cameraCommandId + 1,
      };
    }),

  reopenIntro: () => set({ started: false }),

  flyTo: (locationId) =>
    set((state) => ({
      activeLocation: locationId,
      cameraCommandId: state.cameraCommandId + 1,
    })),

  resetCamera: () =>
    set((state) => ({
      activeLocation: 'overview',
      cameraCommandId: state.cameraCommandId + 1,
    })),

  enterLevel: (levelId, locationId) =>
    set((state) => ({
      activeLevel: levelId,
      activeLocation: locationId || state.activeLocation,
      cameraCommandId: locationId ? state.cameraCommandId + 1 : state.cameraCommandId,
    })),

  exitLevel: () =>
    set((state) => ({
      activeLevel: null,
      activeLocation: 'overview',
      cameraCommandId: state.cameraCommandId + 1,
    })),

  completeLevel: (levelId) =>
    set((state) => ({
      completedLevels: state.completedLevels.includes(levelId)
        ? state.completedLevels
        : [...state.completedLevels, levelId],
    })),

  setIsFlying: (isFlying) => set({ isFlying }),
  toggleDock: () => set((state) => ({ dockCollapsed: !state.dockCollapsed })),
  toggleDebug: () => set((state) => ({ debugOpen: !state.debugOpen })),
  setTotalWindows: (totalWindows) => set({ totalWindows }),

  // Rage engine sync (equality-guarded so calm frames trigger zero React renders)
  updateRageMetrics: (snapshot) =>
    set((state) => {
      const totalEnergy = snapshot.totalRageEnergy;
      const litWindows = Math.min(state.totalWindows, Math.floor(totalEnergy / ENERGY_PER_WINDOW));
      const powerProgress =
        state.totalWindows > 0 ? Math.min(1, totalEnergy / (state.totalWindows * ENERGY_PER_WINDOW)) : 0;

      const sameSignals =
        state.signals.rageClicks === snapshot.signals.rageClicks &&
        state.signals.cursorShakes === snapshot.signals.cursorShakes &&
        state.signals.keyMashes === snapshot.signals.keyMashes &&
        state.signals.tabBlurs === snapshot.signals.tabBlurs &&
        state.signals.rapidMoves === snapshot.signals.rapidMoves;

      if (
        sameSignals &&
        state.rageLevel === snapshot.rageLevel &&
        state.totalRageEnergy === totalEnergy &&
        state.micLevel === snapshot.micLevel &&
        state.micStatus === snapshot.micStatus &&
        state.lastSignal === snapshot.lastSignal &&
        state.fireworksTriggered === snapshot.fireworksTriggered &&
        state.nextFireworkAt === snapshot.nextFireworkAt &&
        state.litWindows === litWindows
      ) {
        return state;
      }

      return {
        rageLevel: snapshot.rageLevel,
        totalRageEnergy: totalEnergy,
        micLevel: snapshot.micLevel,
        micStatus: snapshot.micStatus,
        lastSignal: snapshot.lastSignal,
        signals: snapshot.signals,
        fireworksTriggered: snapshot.fireworksTriggered,
        nextFireworkAt: snapshot.nextFireworkAt,
        litWindows,
        powerProgress,
      };
    }),

  triggerFirework: () =>
    set((state) => ({
      fireworkQueueId: state.fireworkQueueId + 1,
    })),
}));
