/**
 * Curated B.Tech satire titles awarded on the finale BugVersity Certificate.
 */
export const SURVIVOR_TITLES = [
  { minEnergy: 700, title: 'Grid Overload Laureate', line: 'Converted pure semester stress into a glowing campus skyline.' },
  { minEnergy: 480, title: 'Patron Saint of 74.9%', line: 'Fought the ERP, the router, the lift, and the dal — and won.' },
  { minEnergy: 280, title: 'Window Sill Signal Whisperer', line: 'Proved human determination beats institutional WiFi.' },
  { minEnergy: 120, title: 'Stairs Cardio Champion', line: 'Turned waiting into wattage with grace and mild panic.' },
  { minEnergy: 0, title: 'Certified BugVersity Fresher', line: 'Officially entered the twilight quad. The bugs are waiting.' },
];

export function getSurvivorTitle(totalEnergy = 0) {
  return (
    SURVIVOR_TITLES.find((entry) => totalEnergy >= entry.minEnergy) ||
    SURVIVOR_TITLES[SURVIVOR_TITLES.length - 1]
  );
}

export const SEED_LEADERBOARD = [
  { id: 'lb-1', name: 'Aarav Kulkarni', college: 'COEP Tech', energy: 842, levels: 4, title: 'Grid Overload Laureate' },
  { id: 'lb-2', name: 'Neha Deshmukh', college: 'VJTI Mumbai', energy: 765, levels: 4, title: 'Grid Overload Laureate' },
  { id: 'lb-3', name: 'Rohan Patil', college: 'PICT Pune', energy: 690, levels: 4, title: 'Patron Saint of 74.9%' },
  { id: 'lb-4', name: 'Priya Nair', college: 'NIT Nagpur', energy: 615, levels: 3, title: 'Patron Saint of 74.9%' },
  { id: 'lb-5', name: 'Siddharth Joshi', college: 'SPIT Mumbai', energy: 540, levels: 3, title: 'Patron Saint of 74.9%' },
];
