import { useState } from 'react';
import { Bug, Send, X } from 'lucide-react';
import colleges from '../data/colleges.json';
import { BUG_CATEGORIES, submitBugReport } from '../lib/db';
import { useStore } from '../store/useStore';

export default function BugReportModal({ onSubmitted }) {
  const category = useStore((s) => s.pendingBugReport);
  const closeBugReportModal = useStore((s) => s.closeBugReportModal);
  const setBugBoardOpen = useStore((s) => s.setBugBoardOpen);

  const [severity, setSeverity] = useState(8);
  const [complaint, setComplaint] = useState('');
  const [college, setCollege] = useState(colleges[0]);
  const [submitting, setSubmitting] = useState(false);

  if (!category) return null;

  const meta = BUG_CATEGORIES.find((c) => c.id === category) || BUG_CATEGORIES[0];

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    await submitBugReport({
      category: meta.id,
      severity,
      complaint,
      college,
    });
    setSubmitting(false);
    setComplaint('');
    closeBugReportModal(meta.id);
    if (typeof onSubmitted === 'function') onSubmitted();
    setBugBoardOpen(true);
  };

  const handleSkip = () => {
    closeBugReportModal(meta.id);
  };

  return (
    <div
      data-rage-ignore="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      style={{ backgroundColor: 'rgba(10, 13, 30, 0.72)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bug-report-title"
        className="w-full max-w-md rounded-2xl border border-white/14 p-6 text-[#f3f0e8]"
        style={{ backgroundColor: 'rgba(15, 20, 38, 0.96)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e89d43]/20 text-[#ffd27d]">
              <Bug className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="bug-report-title" className="font-display text-xl font-bold tracking-tight">
                Report this bug
              </h2>
              <p className="text-xs text-[#9ea8ca]">{meta.label}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            aria-label="Skip bug report"
            className="cursor-pointer rounded-lg p-1.5 text-[#8f99bf] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Severity slider (1 to 10) */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="bug-severity" className="font-medium text-[#e4e8f5]">
                Severity
              </label>
              <span className="font-mono font-semibold text-[#f5b656] tabular-nums">
                {severity} / 10
              </span>
            </div>
            <input
              id="bug-severity"
              type="range"
              min="1"
              max="10"
              value={severity}
              onChange={(e) => setSeverity(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/12 accent-[#e89d43]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-[#8f99bf]">
              <span>Mild annoyance</span>
              <span>Ruined my semester</span>
            </div>
          </div>

          {/* College dropdown */}
          <div>
            <label htmlFor="bug-college" className="block text-xs font-medium text-[#e4e8f5]">
              College
            </label>
            <select
              id="bug-college"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/14 bg-[#141a30] px-3 py-2 text-xs text-[#f3f0e8] focus:border-[#e89d43] focus:outline-none"
            >
              {colleges.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Optional one-line complaint */}
          <div>
            <label htmlFor="bug-complaint" className="block text-xs font-medium text-[#e4e8f5]">
              One-line complaint <span className="font-normal text-[#8f99bf]">(optional)</span>
            </label>
            <input
              id="bug-complaint"
              type="text"
              maxLength={140}
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              placeholder="e.g. WiFi works only when I lean out the window."
              className="mt-1.5 w-full rounded-lg border border-white/14 bg-[#141a30] px-3 py-2.5 text-xs text-[#f3f0e8] placeholder-[#6d789e] focus:border-[#e89d43] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSkip}
              className="cursor-pointer rounded-lg border border-white/12 px-4 py-2 text-xs font-medium text-[#cfd5eb] hover:bg-white/8"
            >
              Skip
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#e89d43] px-4 py-2 text-xs font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? 'Saving...' : 'Submit bug'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
