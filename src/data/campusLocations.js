/**
 * Canonical camera viewpoints for BugVersity: MIT AOE Edition (Alandi Road, Pune).
 * Each entry defines the destination camera position and OrbitControls look-at target.
 */
export const CAMPUS_LOCATIONS = [
  {
    id: 'overview',
    label: 'Overview',
    subtitle: 'MIT AOE Twilight Quad',
    key: '1',
    position: [36, 22, 40],
    target: [0, 2.8, 0],
    idleOrbit: true,
  },
  {
    id: 'gate1',
    label: 'Gate 1',
    subtitle: 'Main Entrance · Alandi Rd',
    key: '2',
    position: [11, 6.2, 37],
    target: [0, 3.8, 22],
    idleOrbit: false,
  },
  {
    id: 'gate2',
    label: 'Gate 2',
    subtitle: 'Side Gate · Back Entry',
    key: '3',
    position: [-31, 6.2, 16],
    target: [-21, 3.0, 2],
    idleOrbit: false,
  },
  {
    id: 'takshashila',
    label: 'Takshashila',
    subtitle: 'Central Lawn & Steps',
    key: '4',
    position: [12, 8.8, 14],
    target: [0, 1.4, 2],
    idleOrbit: false,
  },
  {
    id: 'canteen',
    label: 'Canteen',
    subtitle: 'Lunch Rush Terrace',
    key: '5',
    position: [30, 8.2, 18],
    target: [17, 2.8, 6],
    idleOrbit: false,
  },
  {
    id: 'library',
    label: 'Library',
    subtitle: 'Reading Hall · Stuck 8:59',
    key: '6',
    position: [4, 9.5, -1],
    target: [-5, 4.2, -15],
    idleOrbit: false,
  },
  {
    id: 'academic',
    label: 'Academic Block',
    subtitle: '75% Attendance HQ',
    key: '7',
    position: [26, 13.5, -2],
    target: [14, 5.8, -13],
    idleOrbit: false,
  },
];

export const INTRO_CAMERA = {
  position: [42, 17, 45],
  target: [0, 3.2, 2],
};

export function getLocationById(id) {
  return CAMPUS_LOCATIONS.find((loc) => loc.id === id) || CAMPUS_LOCATIONS[0];
}
