import seedReports from '../data/seedBugReports.json';

const STORAGE_KEY = 'bugversity_bug_reports_v1';
const VOTED_KEY = 'bugversity_voted_ids_v1';
const LEADERBOARD_KEY = 'bugversity_leaderboard_v1';

export const BUG_CATEGORIES = [
  { id: 'attendance', label: 'Attendance Portal', color: '#ef6b5b' },
  { id: 'wifi', label: 'Hostel WiFi', color: '#5eead4' },
  { id: 'lift', label: 'Academic Lift', color: '#86efac' },
  { id: 'mess', label: 'Mess Food', color: '#f5b656' },
];

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

export function getStorageMode() {
  return hasSupabase ? 'supabase' : 'localStorage';
}

function readLocalReports() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seedReports));
      return [...seedReports];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...seedReports];
  } catch {
    return [...seedReports];
  }
}

function saveLocalReports(reports) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function getVotedIds() {
  try {
    const raw = window.localStorage.getItem(VOTED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveVotedIds(ids) {
  try {
    window.localStorage.setItem(VOTED_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors safely
  }
}

export async function fetchBugReports() {
  if (hasSupabase) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/bug_reports?select=*&order=created_at.desc`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      });
      if (res.ok) {
        const rows = await res.json();
        return rows.map((r) => ({
          id: r.id,
          category: r.category,
          label: r.label,
          severity: Number(r.severity) || 5,
          complaint: r.complaint || '',
          college: r.college || 'BugVersity',
          votes: Number(r.votes) || 1,
          createdAt: r.created_at,
        }));
      }
    } catch {
      // Fall back cleanly to localStorage
    }
  }
  return readLocalReports();
}

export async function submitBugReport({ category, severity, complaint, college }) {
  const cat = BUG_CATEGORIES.find((c) => c.id === category) || BUG_CATEGORIES[0];
  const report = {
    id: `local-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    category: cat.id,
    label: cat.label,
    severity: Math.max(1, Math.min(10, Number(severity) || 5)),
    complaint: String(complaint || '').trim().slice(0, 140),
    college: String(college || 'BugVersity'),
    votes: 1,
    createdAt: new Date().toISOString(),
  };

  if (hasSupabase) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/bug_reports`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          category: report.category,
          label: report.label,
          severity: report.severity,
          complaint: report.complaint,
          college: report.college,
          votes: 1,
        }),
      });
      if (res.ok) {
        const [saved] = await res.json();
        return {
          ...report,
          id: saved?.id || report.id,
        };
      }
    } catch {
      // Fall through to localStorage save
    }
  }

  const current = readLocalReports();
  const updated = [report, ...current];
  saveLocalReports(updated);
  return report;
}

export async function upvoteBugReport(reportId) {
  const voted = getVotedIds();
  if (voted.includes(reportId)) return readLocalReports();

  const updatedVoted = [...voted, reportId];
  saveVotedIds(updatedVoted);

  const current = readLocalReports();
  const updated = current.map((r) =>
    r.id === reportId ? { ...r, votes: (Number(r.votes) || 0) + 1 } : r,
  );
  saveLocalReports(updated);

  if (hasSupabase) {
    const target = updated.find((r) => r.id === reportId);
    if (target) {
      fetch(`${SUPABASE_URL}/rest/v1/bug_reports?id=eq.${encodeURIComponent(reportId)}`, {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ votes: target.votes }),
      }).catch(() => {});
    }
  }

  return updated;
}

export function aggregateBugStats(reports) {
  return BUG_CATEGORIES.map((cat) => {
    const matching = reports.filter((r) => r.category === cat.id);
    const totalVotes = matching.reduce((sum, r) => sum + (Number(r.votes) || 0), 0);
    const avgSeverity =
      matching.length > 0
        ? matching.reduce((sum, r) => sum + (Number(r.severity) || 0), 0) / matching.length
        : 0;
    return {
      ...cat,
      reportCount: matching.length,
      totalVotes,
      avgSeverity: Number(avgSeverity.toFixed(1)),
    };
  }).sort((a, b) => b.totalVotes - a.totalVotes);
}

/* Ready for Stage 8 leaderboard persistence */
export function saveLocalScore(entry) {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = [...list, entry].sort((a, b) => b.energy - a.energy).slice(0, 12);
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [entry];
  }
}

export function readLocalScores() {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
