import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Check,
  Loader2,
  X,
} from 'lucide-react';
import {
  computeSuggestedSubtournamentRanks,
  getPointsForRank,
  isSubtournamentNaturallyFinished,
} from '../utils/customTournamentEngine';

export default function FinalizeSubtournamentModal({
  isOpen,
  subtournament,
  entries,
  entryMembers,
  participantMap,
  matches,
  eliminations,
  manualRanks,
  onClose,
  onConfirm,
}) {
  const [draftRows, setDraftRows] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !subtournament) return;

    setError('');
    setSaving(false);

    if (subtournament.status === 'completed') {
      const existingRows = [...entries]
        .sort((a, b) => (a.final_rank ?? 999) - (b.final_rank ?? 999))
        .map((entry, idx) => ({
          entry,
          rank: entry.final_rank ?? idx + 1,
          points: String(entry.points_awarded ?? 0),
          detail: 'Puntos guardados',
        }));
      setDraftRows(existingRows);
    } else {
      const suggested = computeSuggestedSubtournamentRanks(
        subtournament,
        entries,
        matches,
        eliminations,
        manualRanks,
        participantMap,
        entryMembers
      );
      setDraftRows(
        suggested.map((item) => ({
          ...item,
          points: String(item.points),
        }))
      );
    }
  }, [
    isOpen,
    subtournament,
    entries,
    entryMembers,
    participantMap,
    matches,
    eliminations,
    manualRanks,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (typeof document === 'undefined' || !isOpen || !subtournament) return null;

  const isTeamBased = Boolean(subtournament.config?.is_team_based);
  const pointsScale = Array.isArray(subtournament.points_scale)
    ? subtournament.points_scale
    : [];
  const naturallyFinished = isSubtournamentNaturallyFinished(
    subtournament,
    entries,
    matches,
    eliminations
  );

  const membersByEntry = new Map();
  entryMembers.forEach((em) => {
    if (!membersByEntry.has(em.entry_id)) {
      membersByEntry.set(em.entry_id, []);
    }
    const pName = participantMap.get(em.participant_id)?.name;
    if (pName) membersByEntry.get(em.entry_id).push(pName);
  });

  function handleRankChange(entryId, newRankRaw) {
    const newRank = Number.parseInt(newRankRaw, 10);
    if (Number.isNaN(newRank)) return;

    const autoPoints = getPointsForRank(pointsScale, newRank);
    setDraftRows((prev) =>
      prev.map((row) =>
        row.entry.id === entryId
          ? { ...row, rank: newRank, points: String(autoPoints) }
          : row
      )
    );
  }

  function handlePointsChange(entryId, value) {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.entry.id === entryId ? { ...row, points: value } : row
      )
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const payload = [];
    for (const row of draftRows) {
      const pts = Number(String(row.points ?? 0).trim() || 0);
      if (Number.isNaN(pts) || pts < 0) {
        setError(
          `El puntaje de "${row.entry.entry_name}" debe ser un número válido (>= 0).`
        );
        return;
      }
      payload.push({
        entryId: row.entry.id,
        finalRank: row.rank,
        pointsAwarded: pts,
      });
    }

    setSaving(true);
    try {
      await onConfirm(payload);
      onClose();
    } catch (err) {
      setError(err?.message || 'No se pudo finalizar el subtorneo.');
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:h-auto sm:max-h-[88dvh] sm:rounded-2xl dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
        {/* Header fijo */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-white/[0.08] classic:border-b-2 classic:border-[#1E4638] classic:bg-[#1E4638]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] classic:bg-[#D46F4D] classic:text-[#FBF5E8]">
              <Award className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-slate-900 sm:text-base dark:text-white classic:text-[#FBF5E8]">
                {subtournament.status === 'completed'
                  ? 'Editar puestos y puntos'
                  : 'Finalizar y Repartir Puntos'}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400 classic:text-[#E6C782]">
                {subtournament.name} · Revisá los puestos antes de confirmar.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 classic:text-[#FBF5E8] classic:hover:bg-[#285947]"
            aria-label="Cerrar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo scrolleable */}
        <form
          id="finalize-subtournament-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6"
        >
          {!naturallyFinished && subtournament.status !== 'completed' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                El subtorneo todavía tiene partidos pendientes o más de 1 jugador en
                pie. Puedes ajustar manualmente los puestos debajo si igualmente
                deseas finalizarlo ahora.
              </span>
            </div>
          )}

          {isTeamBased && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-200">
              Cada jugador integrante de un equipo recibirá el puntaje asignado a su
              equipo en la Tabla General del torneo.
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/[0.08] classic:border-2 classic:border-[#1E4638]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-[#0B0E14] dark:text-slate-400 classic:bg-[#EFE2CC] classic:text-[#1E4638]">
                  <th className="px-3.5 py-3">Competidor</th>
                  <th className="w-28 px-2 py-3 text-center">Puesto</th>
                  <th className="w-24 px-2 py-3 text-center">Puntos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white dark:divide-white/[0.06] dark:bg-[#141923] classic:divide-[#1E4638]/15 classic:bg-[#FBF5E8]">
                {draftRows.map((row) => {
                  const members = membersByEntry.get(row.entry.id) || [];
                  return (
                    <tr key={row.entry.id}>
                      <td className="px-3.5 py-3">
                        <p className="font-bold text-slate-900 dark:text-white classic:text-[#1E4638]">
                          {row.entry.entry_name}
                        </p>
                        {isTeamBased && members.length > 0 ? (
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {members.join(', ')}
                          </p>
                        ) : (
                          row.detail && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {row.detail}
                            </p>
                          )
                        )}
                      </td>

                      <td className="px-2 py-3 text-center">
                        <select
                          value={row.rank}
                          onChange={(e) =>
                            handleRankChange(row.entry.id, e.target.value)
                          }
                          className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-xs font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-white"
                        >
                          {entries.map((_, idx) => (
                            <option key={idx + 1} value={idx + 1}>
                              {idx + 1}.º
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-2 py-3 text-center">
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={row.points}
                          onChange={(e) =>
                            handlePointsChange(row.entry.id, e.target.value)
                          }
                          className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center font-mono text-sm font-extrabold text-emerald-700 focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-[#CCFF00]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </form>

        {/* Footer fijo siempre visible en celular */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4 dark:border-white/[0.08] dark:bg-[#141923] classic:border-t-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 sm:flex-none dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="finalize-subtournament-form"
            disabled={saving}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-sm hover:bg-emerald-700 disabled:opacity-60 sm:flex-none dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8] classic:shadow-[2px_2px_0_#1E4638]"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>{saving ? 'Guardando...' : 'Confirmar y Repartir'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}