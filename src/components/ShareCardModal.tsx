import React, { useEffect, useState } from 'react';
import {
  Download,
  Share2,
  X,
  Trophy,
  Check,
  ShieldCheck,
  ShieldAlert,
  Zap,
  Swords,
} from 'lucide-react';
import { CompletedWorkout, UserProfile } from '../types';
import { formatTonnageFun } from '../engine/trainingEngine';
import {
  SPEED_BONUS_DAYS_REDUCTION,
  SPEED_BONUS_SESSIONS_PER_WEEK,
} from '../engine/rankMechanics';
import { generateShareCardDataUrl } from '../utils/shareCard';

interface ShareCardModalProps {
  workout: CompletedWorkout | null;
  profile: UserProfile;
  consecutiveDays?: number;
  fastSessionsThisWeek?: number;
  speedBonusClaimedThisWeek?: boolean;
  speedBonusSessionsPerWeek?: number;
  speedBonusDaysReduction?: number;
  isJustFinished?: boolean;
  onClose: () => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  workout,
  profile,
  consecutiveDays,
  fastSessionsThisWeek = 0,
  speedBonusClaimedThisWeek = false,
  speedBonusSessionsPerWeek = SPEED_BONUS_SESSIONS_PER_WEEK,
  speedBonusDaysReduction = SPEED_BONUS_DAYS_REDUCTION,
  isJustFinished = false,
  onClose,
}) => {
  const [format, setFormat] = useState<'story' | 'square'>('story');
  const [dataUrl, setDataUrl] = useState<string>('');
  const [sharedFeedback, setSharedFeedback] = useState(false);

  useEffect(() => {
    if (!workout) return;
    let active = true;
    generateShareCardDataUrl(workout, profile, format, consecutiveDays).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [workout, profile, format, consecutiveDays]);

  if (!workout) return null;

  const fun = formatTonnageFun(workout.totalVolumeKg);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `zero-excuse-${workout.finishedAt.slice(0, 10)}-${format}.png`;
    a.click();
    setSharedFeedback(true);
    setTimeout(() => setSharedFeedback(false), 2000);
  };

  const handleNativeShare = async () => {
    if (!dataUrl) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `zero-excuse-${format}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `ZERO EXCUSE — ${workout.name}`,
          text: `${workout.totalVolumeKg.toLocaleString('fr-FR')} kg (${fun.label}) #ZeroExcuse`,
          files: [file],
        });
        setSharedFeedback(true);
        return;
      }
    } catch {
      // Fallback
    }
    handleDownload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 shadow-2xl max-h-[92vh] overflow-y-auto animate-pop-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400">
              {isJustFinished ? `+${workout.xpEarned} XP` : 'Share Card'}
            </p>
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              {isJustFinished ? 'Séance validée' : workout.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Ascension Boss Trial Result Verdict */}
          {workout.ascensionResult && (
            <div
              className={`rounded-2xl p-4 border space-y-2 ${
                workout.ascensionResult.passed
                  ? 'bg-gradient-to-br from-amber-500/20 to-emerald-500/10 border-amber-400/60'
                  : 'bg-rose-500/15 border-rose-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 text-white">
                  <Swords
                    className={`w-4 h-4 ${
                      workout.ascensionResult.passed ? 'text-amber-400' : 'text-rose-400'
                    }`}
                  />
                  {workout.ascensionResult.passed
                    ? `Épreuve Boss ${workout.ascensionResult.toCode} Vaincue !`
                    : `Épreuve Boss ${workout.ascensionResult.toCode} Échouée`}
                </span>
                <span className="text-[11px] font-extrabold text-amber-300">
                  {workout.ascensionResult.actualMin}m / {workout.ascensionResult.timeLimitMin}m max
                </span>
              </div>
              {workout.ascensionResult.passed ? (
                <p className="text-xs text-emerald-200 font-semibold">
                  Boss maîtrisé avec {workout.ascensionResult.integrityScore}% d’intégrité et 0 série sautée.
                </p>
              ) : (
                <ul className="space-y-1 text-[11px] text-rose-200">
                  {workout.ascensionResult.failureReasons.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Anti-Cheat Integrity & Speed Bonus Summary */}
          {workout.integrity && (
            <div
              className={`rounded-2xl p-3.5 border space-y-2 ${
                workout.integrity.status === 'verified_fast'
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : workout.integrity.status === 'verified'
                  ? 'bg-zinc-950 border-zinc-800'
                  : 'bg-rose-500/10 border-rose-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-white">
                  {workout.integrity.score >= 85 ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                  )}
                  Intégrité Chrono : {workout.integrity.score}%
                </span>
                <span className="text-[11px] font-bold text-amber-400">
                  {workout.integrity.actualMin}m / {workout.integrity.plannedMin}m
                </span>
              </div>
              <p className="text-xs font-semibold text-zinc-200">
                {workout.integrity.verdictLabel}
              </p>
              {workout.integrity.reasons[0] && (
                <p className="text-[11px] text-zinc-400 leading-snug">
                  {workout.integrity.reasons[0]}
                </p>
              )}
              {isJustFinished && (
                <div className="pt-1.5 border-t border-zinc-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400 flex items-center gap-1 font-semibold">
                    <Zap className="w-3.5 h-3.5 text-amber-400" /> Bonus vitesse (-
                    {String(speedBonusDaysReduction).replace('.', ',')}j)
                  </span>
                  <span className="font-extrabold text-emerald-400">
                    {speedBonusClaimedThisWeek
                      ? 'Débloqué cette semaine !'
                      : `${fastSessionsThisWeek}/${speedBonusSessionsPerWeek} séances éclair`}
                  </span>
                </div>
              )}
            </div>
          )}

          {workout.microWins.length > 0 && (
            <div className="space-y-1.5">
              {workout.microWins.map((win, idx) => (
                <div
                  key={idx}
                  className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-200 flex items-center gap-2"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{win}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-center">
            <div className="inline-flex rounded-xl bg-zinc-900 p-1 border border-zinc-800">
              <button
                onClick={() => setFormat('story')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  format === 'story' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                Story 9:16
              </button>
              <button
                onClick={() => setFormat('square')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  format === 'square' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                Carré 1:1
              </button>
            </div>
          </div>

          <div className="flex justify-center bg-zinc-950 rounded-2xl p-3 border border-zinc-800">
            {dataUrl ? (
              <img
                src={dataUrl}
                alt="Zero Excuse Share Card"
                className={`rounded-xl object-contain ${format === 'story' ? 'max-h-[340px]' : 'max-h-[290px]'}`}
              />
            ) : (
              <div className="h-52 flex items-center justify-center text-xs text-zinc-500">
                Rendu...
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleNativeShare}
              className="py-3 rounded-2xl bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              {sharedFeedback ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              Partager
            </button>
            <button
              onClick={handleDownload}
              className="py-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4 text-amber-400" /> PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
