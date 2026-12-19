import { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Award, Check, Copy, Download, Trophy, X } from 'lucide-react';
import colleges from '../data/colleges.json';
import { saveLocalScore } from '../lib/db';
import { getSurvivorTitle } from '../lib/jokes';
import { useStore } from '../store/useStore';
import Leaderboard from './Leaderboard';

export default function Certificate() {
  const finaleOpen = useStore((s) => s.finaleOpen);
  const setFinaleOpen = useStore((s) => s.setFinaleOpen);
  const totalRageEnergy = useStore((s) => s.totalRageEnergy);
  const litWindows = useStore((s) => s.litWindows);
  const totalWindows = useStore((s) => s.totalWindows);
  const completedLevels = useStore((s) => s.completedLevels);

  const [tab, setTab] = useState('certificate'); // 'certificate' | 'leaderboard'
  const [studentName, setStudentName] = useState('');
  const [college, setCollege] = useState(colleges[0]);
  const [downloading, setDownloading] = useState(false);
  const [savedScoreId, setSavedScoreId] = useState(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const certNodeRef = useRef(null);

  if (!finaleOpen) return null;

  const displayName = studentName.trim() || 'Anonymous Engineer';
  const energy = Math.round(totalRageEnergy);
  const rank = getSurvivorTitle(energy);
  const dateLabel = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleDownload = async () => {
    if (!certNodeRef.current) return;
    setDownloading(true);
    setErrorMsg('');
    try {
      const dataUrl = await toPng(certNodeRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#0e1428',
      });
      const link = document.createElement('a');
      link.download = `bugversity-certificate-${displayName.toLowerCase().replace(/\s+/g, '-')}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setErrorMsg('Could not export image in this browser. Try taking a screenshot.');
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveToLeaderboard = () => {
    const id = `user-${Date.now()}`;
    saveLocalScore({
      id,
      name: displayName,
      college,
      energy,
      levels: completedLevels.length,
      title: rank.title,
    });
    setSavedScoreId(id);
    setTab('leaderboard');
  };

  const handleCopyCaption = async () => {
    const caption = `I survived ${completedLevels.length}/4 BugVersity nightmares (${displayName}, ${college}) and converted ${energy} J of rage into campus light as "${rank.title}". #BeautyAndBug #BugVersity`;
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      setErrorMsg('Clipboard access unavailable. Select and copy your certificate details instead.');
    }
  };

  return (
    <div
      data-rage-ignore="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6"
      style={{ backgroundColor: 'rgba(10, 13, 30, 0.82)' }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="finale-dialog-title"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#f5c062]/30 text-[#f3f0e8]"
        style={{ backgroundColor: 'rgba(13, 18, 36, 0.98)' }}
      >
        {/* Modal Header with Certificate / Leaderboard switch */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-4">
            <h2 id="finale-dialog-title" className="font-display text-lg font-bold tracking-tight">
              BugVersity Finale
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-white/8 p-1">
              <button
                type="button"
                onClick={() => setTab('certificate')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'certificate'
                    ? 'bg-[#e89d43] text-[#111528]'
                    : 'text-[#cfd5eb] hover:text-white'
                }`}
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Certificate</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('leaderboard')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'leaderboard'
                    ? 'bg-[#e89d43] text-[#111528]'
                    : 'text-[#cfd5eb] hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Leaderboard</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFinaleOpen(false)}
            aria-label="Close finale panel"
            className="cursor-pointer rounded-lg p-2 text-[#9ea8ca] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'certificate' ? (
            <div className="space-y-5">
              {/* Name & College customization */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="cert-name" className="block text-xs font-medium text-[#cfd5eb]">
                    Your name
                  </label>
                  <input
                    id="cert-name"
                    type="text"
                    maxLength={36}
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Enter name for certificate"
                    className="mt-1 w-full rounded-lg border border-white/14 bg-[#141a30] px-3 py-2 text-xs text-[#f8f4ec] placeholder-[#6e799e] focus:border-[#e89d43] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cert-college" className="block text-xs font-medium text-[#cfd5eb]">
                    College
                  </label>
                  <select
                    id="cert-college"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/14 bg-[#141a30] px-3 py-2 text-xs text-[#f8f4ec] focus:border-[#e89d43] focus:outline-none"
                  >
                    {colleges.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Exportable Certificate Frame (captured via html-to-image) */}
              <div
                ref={certNodeRef}
                className="relative overflow-hidden rounded-xl border border-[#c9954d]/60 bg-[#0e1428] p-7 text-center text-[#f8f4ec] md:p-9"
              >
                {/* Inner hairline gilt frame */}
                <div className="pointer-events-none absolute inset-3 rounded-lg border border-[#c9954d]/30" />

                <div className="relative space-y-3">
                  <p className="font-mono text-[11px] tracking-widest text-[#d4a562]">
                    BEAUTY AND BUG · OFFICIAL SURVIVOR AWARD
                  </p>
                  <h3 className="font-display text-3xl font-bold tracking-tight text-[#fff6e5] md:text-4xl">
                    BugVersity
                  </h3>
                  <p className="pt-1 text-xs text-[#a6b0d1]">
                    This certifies that
                  </p>
                  <p className="font-display text-2xl font-bold text-[#ffd27d] md:text-3xl">
                    {displayName}
                  </p>
                  <p className="text-xs text-[#b9c1de]">
                    {college}
                  </p>

                  <div className="mx-auto my-3 h-px w-24 bg-[#c9954d]/45" />

                  <p className="font-display text-lg font-semibold text-[#f8f4ec]">
                    {rank.title}
                  </p>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-[#cfd5eb]">
                    {rank.line}
                  </p>

                  {/* Stats row */}
                  <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 font-mono tabular-nums">
                    <div>
                      <div className="text-lg font-bold text-[#ffd27d]">{energy} J</div>
                      <div className="text-[10px] text-[#8f99bf]">Energy generated</div>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-[#f8f4ec]">
                        {litWindows}/{totalWindows}
                      </div>
                      <div className="text-[10px] text-[#8f99bf]">Windows lit</div>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-[#86efac]">
                        {completedLevels.length}/4
                      </div>
                      <div className="text-[10px] text-[#8f99bf]">Bugs survived</div>
                    </div>
                  </div>

                  <div className="pt-4 font-mono text-[10px] text-[#848fb5]">
                    Issued {dateLabel} · Turning pain into light
                  </div>
                </div>
              </div>

              {errorMsg && (
                <p className="text-center text-xs text-[#ef6b5b]">{errorMsg}</p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#e89d43] px-5 py-2.5 text-xs font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57] disabled:opacity-60"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{downloading ? 'Exporting PNG...' : 'Download PNG'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/16 px-4 py-2.5 text-xs font-semibold text-[#cfd5eb] transition-colors hover:bg-white/10"
                >
                  {copiedCaption ? (
                    <Check className="h-4 w-4 text-[#86efac]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{copiedCaption ? 'Copied!' : 'Copy caption'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveToLeaderboard}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/16 px-5 py-2.5 text-xs font-semibold text-[#f8f4ec] transition-colors hover:bg-white/10"
                >
                  {savedScoreId ? (
                    <Check className="h-4 w-4 text-[#86efac]" aria-hidden="true" />
                  ) : (
                    <Trophy className="h-4 w-4 text-[#f5b656]" aria-hidden="true" />
                  )}
                  <span>{savedScoreId ? 'Score saved' : 'Post to Leaderboard'}</span>
                </button>
              </div>
            </div>
          ) : (
            <Leaderboard highlightId={savedScoreId} />
          )}
        </div>
      </section>
    </div>
  );
}
