import { useMemo } from 'react';
import { readLocalScores } from '../lib/db';
import { SEED_LEADERBOARD } from '../lib/jokes';

export default function Leaderboard({ highlightId = null }) {
  const entries = useMemo(() => {
    const local = readLocalScores();
    return [...local, ...SEED_LEADERBOARD]
      .sort((a, b) => b.energy - a.energy)
      .slice(0, 10);
  }, [highlightId]);

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h3 className="text-xs font-semibold text-[#e4e8f5]">
          Top Rage-to-Light Contributors
        </h3>
        <span className="font-mono text-[11px] text-[#8f99bf]">
          Ranked by energy (J)
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-white/5 text-[#9ea8ca]">
            <tr>
              <th className="px-3.5 py-2.5 font-medium">#</th>
              <th className="px-3.5 py-2.5 font-medium">Student</th>
              <th className="hidden px-3.5 py-2.5 font-medium sm:table-cell">College</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Levels</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Energy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8 tabular-nums">
            {entries.map((row, index) => {
              const isHighlighted = highlightId && row.id === highlightId;
              return (
                <tr
                  key={row.id}
                  className={isHighlighted ? 'bg-[#e89d43]/14 text-[#fff4d9]' : 'hover:bg-white/4'}
                >
                  <td className="px-3.5 py-2.5 font-mono text-[#9ea8ca]">{index + 1}</td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium text-[#f8f4ec]">{row.name}</div>
                    <div className="text-[10px] text-[#8f99bf]">{row.title}</div>
                  </td>
                  <td className="hidden px-3.5 py-2.5 text-[#b9c1de] sm:table-cell">
                    {row.college}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono text-[#cfd5eb]">
                    {row.levels}/4
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-[#ffd27d]">
                    {row.energy} J
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
