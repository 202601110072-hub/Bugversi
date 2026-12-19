import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import branchesData from '../data/branches.json';
import { useStore } from '../store/useStore';

export default function Intro() {
  const started = useStore((s) => s.started);
  const savedProfile = useStore((s) => s.profile);
  const startExperience = useStore((s) => s.startExperience);

  const [name, setName] = useState(savedProfile.name || '');
  const [branch, setBranch] = useState(savedProfile.branch || branchesData.branches[0].label);
  const [year, setYear] = useState(savedProfile.year || 'TE');

  if (started) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    startExperience({
      name: name.trim() || 'Student',
      branch,
      year,
    });
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-8 md:p-12"
      style={{
        background:
          'linear-gradient(180deg, rgba(10,13,34,0.48) 0%, rgba(10,13,34,0.06) 38%, rgba(10,13,34,0.78) 100%)',
      }}
    >
      {/* Top quiet competition kicker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <span className="font-display text-lg font-bold tracking-tight text-[#f8f4ec]">
            BugVersity
          </span>
          <span className="text-xs text-[#cfd4e8]">MIT AOE Edition</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#c7cde4]">
          <span>Beauty and Bug</span>
          <span aria-hidden="true">·</span>
          <span>Alandi Road, Pune</span>
        </div>
      </div>

      {/* Bottom-left hero + compact personalisation form keeping the 3D campus wide open */}
      <div className="pointer-events-auto grid max-w-4xl grid-cols-1 items-end gap-6 lg:grid-cols-[1.15fr_0.95fr]">
        <div className="space-y-3">
          <h1
            className="font-display text-[clamp(2.25rem,4.6vw,3.65rem)] leading-[1.03] font-bold tracking-tight text-[#f8f4ec]"
            style={{ textWrap: 'balance' }}
          >
            Welcome to BugVersity. Population: you.
          </h1>
          <p className="max-w-md text-[15px] leading-relaxed text-[#cfd4e8]">
            MIT Academy of Engineering at twilight. Every window starts dark — explore Gate 1, Gate 2, Takshashila Lawn, the canteen, and library before the chaos begins.
          </p>
        </div>

        {/* Clean dark-glass personalisation card */}
        <form
          onSubmit={handleSubmit}
          className="w-full space-y-3 rounded-2xl border border-white/14 p-5 text-[#f3f0e8]"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.88)' }}
        >
          <div>
            <label htmlFor="student-name" className="block text-[11px] font-medium text-[#b9c1de]">
              Your name
            </label>
            <input
              id="student-name"
              type="text"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rohan"
              className="mt-1 w-full rounded-lg border border-white/14 bg-[#121830] px-3 py-2 text-xs text-[#f8f4ec] placeholder-[#6e799e] focus:border-[#e89d43] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.4fr_1fr]">
            <div>
              <label htmlFor="student-branch" className="block text-[11px] font-medium text-[#b9c1de]">
                Branch
              </label>
              <select
                id="student-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/14 bg-[#121830] px-2.5 py-2 text-xs text-[#f8f4ec] focus:border-[#e89d43] focus:outline-none"
              >
                {branchesData.branches.map((b) => (
                  <option key={b.id} value={b.label}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="student-year" className="block text-[11px] font-medium text-[#b9c1de]">
                Year
              </label>
              <select
                id="student-year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/14 bg-[#121830] px-2.5 py-2 text-xs text-[#f8f4ec] focus:border-[#e89d43] focus:outline-none"
              >
                {branchesData.years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#e89d43] px-5 py-2.5 text-xs font-semibold text-[#111528] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#f2ad57] active:translate-y-0 whitespace-nowrap shrink-0"
            >
              <span>Enter Campus</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-[11px] text-[#9ea8ca]">
              Drag to orbit · Scroll to zoom
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
