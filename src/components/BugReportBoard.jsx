import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, ThumbsUp, X } from 'lucide-react';
import {
  aggregateBugStats,
  fetchBugReports,
  getVotedIds,
  upvoteBugReport,
} from '../lib/db';
import { useStore } from '../store/useStore';

export default function BugReportBoard({ refreshKey = 0 }) {
  const open = useStore((s) => s.bugBoardOpen);
  const setBugBoardOpen = useStore((s) => s.setBugBoardOpen);

  const [reports, setReports] = useState([]);
  const [votedIds, setVotedIds] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    const data = await fetchBugReports();
    setReports(data);
    setVotedIds(getVotedIds());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (open) {
      loadReports();
    }
  }, [open, refreshKey, loadReports]);

  const stats = useMemo(() => aggregateBugStats(reports), [reports]);
  const maxVotes = useMemo(
    () => Math.max(1, ...stats.map((s) => s.totalVotes)),
    [stats],
  );
  const totalVotes = useMemo(
    () => stats.reduce((sum, s) => sum + s.totalVotes, 0),
    [stats],
  );

  const handleUpvote = async (id) => {
    const updated = await upvoteBugReport(id);
    setReports(updated);
    setVotedIds(getVotedIds());
  };

  if (!open) return null;

  return (
    <div
      data-rage-ignore="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8"
      style={{ backgroundColor: 'rgba(10, 13, 30, 0.78)' }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="campus-bug-report-title"
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/14 text-[#f3f0e8]"
        style={{ backgroundColor: 'rgba(14, 19, 36, 0.97)' }}
      >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e89d43]/20 text-[#ffd27d]">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="campus-bug-report-title" className="font-display text-xl font-bold tracking-tight">
                Campus Bug Report
              </h2>
              <p className="font-mono text-[11px] text-[#9ea8ca] tabular-nums">
                {reports.length} reports · {totalVotes} aggregate votes
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBugBoardOpen(false)}
            aria-label="Close Campus Bug Report"
            className="cursor-pointer rounded-lg p-2 text-[#9ea8ca] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Horizontal Bar Chart of Top Campus Bugs */}
          <div>
            <h3 className="text-xs font-semibold text-[#d5daf0]">
              Top campus frustrations by votes
            </h3>
            <div className="mt-3 space-y-3">
              {stats.map((row) => {
                const widthPct = Math.round((row.totalVotes / maxVotes) * 100);
                return (
                  <div key={row.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#f8f4ec]">{row.label}</span>
                      <span className="font-mono text-[11px] text-[#b9c1de] tabular-nums">
                        {row.totalVotes} votes · avg {row.avgSeverity}/10
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-md bg-white/8">
                      <div
                        className="h-full rounded-md transition-all duration-300"
                        style={{
                          width: `${Math.max(4, widthPct)}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Student complaint stream with live upvoting */}
          <div className="border-t border-white/10 pt-5">
            <h3 className="text-xs font-semibold text-[#d5daf0]">
              Recent student complaints
            </h3>

            {loading ? (
              <p className="mt-3 text-xs text-[#8f99bf]">Loading campus reports...</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/8">
                {reports.slice(0, 12).map((item) => {
                  const hasVoted = votedIds.includes(item.id);
                  return (
                    <li key={item.id} className="flex items-start justify-between gap-4 py-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9ea8ca]">
                          <span className="font-medium text-[#e4e8f5]">{item.label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.college}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#f5b656] tabular-nums">
                            {item.severity}/10
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#cfd5eb]">
                          {item.complaint || 'Too stunned to write a complaint.'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleUpvote(item.id)}
                        disabled={hasVoted}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          hasVoted
                            ? 'border-[#e89d43]/40 bg-[#e89d43]/15 text-[#ffd27d] cursor-default'
                            : 'border-white/12 text-[#d5daf0] hover:bg-white/10'
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                        <span>{item.votes}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
