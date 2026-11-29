import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import { getPotBadgeColor } from '../utils/potBalancer';
import { shuffleArray } from '../utils/tournamentEngine';
import Avatar from './Avatar';

export default function PotSetsModal({
  isOpen,
  tournamentId,
  participants,
  potSets,
  potAssignments,
  isAdmin,
  onClose,
  onChanged,
}) {
  const [view, setView] = useState('list');
  const [editingSetId, setEditingSetId] = useState(null);
  const [setName, setSetName] = useState('');
  const [potCount, setPotCount] = useState(4);
  const [draftAssignments, setDraftAssignments] = useState({});

  const [saving, setSaving] = useState(false);
  const [deletingSetId, setDeletingSetId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setView('list');
    setEditingSetId(null);
    setConfirmDeleteId(null);
    setError('');
  }, [isOpen]);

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
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  const participantMap = useMemo(
    () => new Map(participants.map((p) => [p.id, p])),
    [participants]
  );

  // Cantidad de ranuras por bombo (reparto equitativo)
  const slotCounts = useMemo(() => {
    const n = participants.length;
    const base = Math.floor(n / potCount);
    const rem = n % potCount;
    return Array.from({ length: potCount }, (_, idx) => base + (idx < rem ? 1 : 0));
  }, [participants.length, potCount]);

  // Participantes aún no asignados a ningún bombo
  const unassignedParticipants = useMemo(
    () => participants.filter((p) => !draftAssignments[p.id]),
    [participants, draftAssignments]
  );

  // Autocompletar el último bombo cuando todos los anteriores (1 .. potCount-1) llenaron sus ranuras
  useEffect(() => {
    if (!isOpen || view !== 'form' || participants.length === 0 || potCount < 2) {
      return;
    }
    if (unassignedParticipants.length === 0) return;

    let allEarlierFilled = true;
    for (let potNum = 1; potNum < potCount; potNum += 1) {
      const assignedInPot = participants.filter(
        (p) => draftAssignments[p.id] === potNum
      ).length;
      if (assignedInPot < slotCounts[potNum - 1]) {
        allEarlierFilled = false;
        break;
      }
    }

    if (allEarlierFilled) {
      setDraftAssignments((prev) => {
        const next = { ...prev };
        unassignedParticipants.forEach((p) => {
          next[p.id] = potCount;
        });
        return next;
      });
    }
  }, [isOpen, view, participants, potCount, draftAssignments, slotCounts, unassignedParticipants]);

  if (typeof document === 'undefined' || !isOpen) return null;

  function openCreateForm() {
    setError('');
    setEditingSetId(null);
    setSetName('');
    setPotCount(Math.min(4, Math.max(2, participants.length || 4)));
    setDraftAssignments({});
    setView('form');
  }

  function openEditForm(potSet) {
    setError('');
    setEditingSetId(potSet.id);
    setSetName(potSet.name);
    setPotCount(potSet.pot_count);

    const nextAssign = {};
    potAssignments
      .filter((a) => a.pot_set_id === potSet.id)
      .forEach((a) => {
        nextAssign[a.participant_id] = a.pot_number;
      });
    setDraftAssignments(nextAssign);
    setView('form');
  }

  function handleChangePotCount(nextCount) {
    const clamped = Math.max(2, Math.min(10, nextCount));
    setPotCount(clamped);
    setDraftAssignments((prev) => {
      const cleaned = {};
      Object.entries(prev).forEach(([pId, pNum]) => {
        if (pNum >= 1 && pNum <= clamped) {
          cleaned[pId] = pNum;
        }
      });
      return cleaned;
    });
  }

  function handleRandomDistribute() {
    if (participants.length === 0) return;
    const shuffled = shuffleArray(participants);
    const next = {};
    shuffled.forEach((p, idx) => {
      next[p.id] = (idx % potCount) + 1;
    });
    setDraftAssignments(next);
  }

  function handleAssignToPot(participantId, potNum) {
    if (!participantId) return;
    setDraftAssignments((prev) => ({
      ...prev,
      [participantId]: potNum,
    }));
  }

  function handleRemoveFromPot(participantId) {
    setDraftAssignments((prev) => {
      const next = { ...prev };
      delete next[participantId];
      return next;
    });
  }

  async function handleSaveSet(e) {
    e.preventDefault();
    if (!isAdmin) return;
    setError('');

    const cleanName = setName.trim();
    if (!cleanName) {
      setError('Ingresa un nombre para el set de bombos (ej: Bombos FIFA).');
      return;
    }

    setSaving(true);

    try {
      let targetSetId = editingSetId;

      if (targetSetId) {
        const { error: updateError } = await supabase
          .from('tournament_pot_sets')
          .update({
            name: cleanName,
            pot_count: potCount,
          })
          .eq('id', targetSetId);

        if (updateError) throw updateError;

        const { error: clearError } = await supabase
          .from('tournament_pot_assignments')
          .delete()
          .eq('pot_set_id', targetSetId);

        if (clearError) throw clearError;
      } else {
        const { data: createdSet, error: createError } = await supabase
          .from('tournament_pot_sets')
          .insert({
            tournament_id: tournamentId,
            name: cleanName,
            pot_count: potCount,
          })
          .select()
          .single();

        if (createError) throw createError;
        targetSetId = createdSet.id;
      }

      const rowsToInsert = Object.entries(draftAssignments)
        .filter(
          ([pId, pNum]) =>
            participantMap.has(pId) && pNum >= 1 && pNum <= potCount
        )
        .map(([participant_id, pot_number]) => ({
          pot_set_id: targetSetId,
          participant_id,
          pot_number,
        }));

      if (rowsToInsert.length > 0) {
        const { error: insertAssignError } = await supabase
          .from('tournament_pot_assignments')
          .insert(rowsToInsert);

        if (insertAssignError) throw insertAssignError;
      }

      await onChanged();
      setView('list');
    } catch (err) {
      setError(err?.message || 'No se pudo guardar el set de bombos.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSet(setId) {
    if (!isAdmin) return;
    setError('');
    setDeletingSetId(setId);

    try {
      const { error: deleteError } = await supabase
        .from('tournament_pot_sets')
        .delete()
        .eq('id', setId);

      if (deleteError) throw deleteError;
      setConfirmDeleteId(null);
      await onChanged();
    } catch (err) {
      setError(err?.message || 'No se pudo eliminar el set de bombos.');
    } finally {
      setDeletingSetId(null);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:h-auto sm:max-h-[88dvh] sm:rounded-2xl dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
        {/* Header fijo */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-white/[0.08] classic:border-b-2 classic:border-[#1E4638] classic:bg-[#1E4638]">
          <div className="flex min-w-0 items-center gap-2.5">
            {view === 'form' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setView('list')}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-white/10 classic:text-[#FBF5E8] classic:hover:bg-[#285947]"
                aria-label="Volver a lista de bombos"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] classic:bg-[#D46F4D] classic:text-[#FBF5E8]">
              <Layers className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold text-slate-900 sm:text-lg dark:text-white classic:text-[#FBF5E8]">
                {view === 'list'
                  ? 'Sistema de Bombos'
                  : editingSetId
                  ? 'Editar Set de Bombos'
                  : 'Nuevo Set de Bombos'}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400 classic:text-[#E6C782]">
                Bombo 1 = cabezas de serie · El último bombo se completa solo.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 classic:text-[#FBF5E8] classic:hover:bg-[#285947]"
            aria-label="Cerrar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo scrolleable */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {view === 'list' ? (
            <div className="space-y-4">
              {isAdmin && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-emerald-700 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Crear set de bombos</span>
                  </button>
                </div>
              )}

              {potSets.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center dark:border-white/10 dark:bg-white/[0.02]">
                  <Layers className="mx-auto mb-3 h-8 w-8 text-slate-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    No hay sets de bombos guardados
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                    {isAdmin
                      ? 'Crea sets como "Bombos Fútbol" o "Bombos Truco" divididos de 2 a 10 bombos para equilibrar equipos.'
                      : 'El administrador todavía no configuró bombos para este torneo.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {potSets.map((ps) => {
                    const setAssigns = potAssignments.filter(
                      (a) => a.pot_set_id === ps.id
                    );
                    const isDeleting = deletingSetId === ps.id;
                    const isConfirming = confirmDeleteId === ps.id;

                    return (
                      <div
                        key={ps.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#FFFBF4]"
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
                              {ps.name}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {ps.pot_count} bombos · {setAssigns.length} de{' '}
                              {participants.length} jugadores asignados
                            </p>
                          </div>

                          {isAdmin && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditForm(ps)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Editar</span>
                              </button>

                              {!isConfirming ? (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(ps.id)}
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:border-rose-200 hover:bg-rose-50 dark:border-white/10 dark:bg-white/5 dark:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Eliminar</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handleDeleteSet(ps.id)}
                                    className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700"
                                  >
                                    {isDeleting ? '...' : 'Confirmar'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded bg-white px-2 py-0.5 font-semibold text-slate-600"
                                  >
                                    No
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {Array.from({ length: ps.pot_count }, (_, idx) => {
                            const potNum = idx + 1;
                            const potPlayers = setAssigns
                              .filter((a) => a.pot_number === potNum)
                              .map((a) => participantMap.get(a.participant_id)?.name)
                              .filter(Boolean);

                            return (
                              <div
                                key={potNum}
                                className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-white/[0.06] dark:bg-white/[0.03] classic:border-[#1E4638]/20 classic:bg-[#EFE2CC]/60"
                              >
                                <span
                                  className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${getPotBadgeColor(
                                    potNum
                                  )}`}
                                >
                                  Bombo {potNum}
                                </span>
                                <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-200 classic:text-[#1E4638]">
                                  {potPlayers.length > 0 ? (
                                    potPlayers.join(', ')
                                  ) : (
                                    <span className="text-slate-400">Vacío</span>
                                  )}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form
              id="pot-sets-form"
              onSubmit={handleSaveSet}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pot-set-name"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                  >
                    Nombre del set *
                  </label>
                  <input
                    id="pot-set-name"
                    type="text"
                    required
                    maxLength={60}
                    value={setName}
                    onChange={(e) => setSetName(e.target.value)}
                    placeholder="Ej: Bombos Fútbol, Bombos Truco..."
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-white"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    Cantidad de bombos (2 a 10)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => handleChangePotCount(num)}
                        className={`h-9 w-9 rounded-xl border text-xs font-extrabold transition ${
                          potCount === num
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs dark:border-[#CCFF00] dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-[#1E4638] classic:bg-[#1E4638] classic:text-[#FBF5E8]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-[#1E4638]/25 classic:bg-[#EFE2CC]">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 classic:text-[#1E4638]">
                  Elegí participantes en cada bombo ({unassignedParticipants.length} sin asignar)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRandomDistribute}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                  >
                    <Shuffle className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Al azar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftAssignments({})}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Limpiar</span>
                  </button>
                </div>
              </div>

              {/* Bombos con ranuras directas */}
              {participants.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                  Agrega participantes al torneo para asignarlos a los bombos.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from({ length: potCount }, (_, idx) => {
                    const potNum = idx + 1;
                    const isLastPot = potNum === potCount;
                    const members = participants.filter(
                      (p) => draftAssignments[p.id] === potNum
                    );
                    const targetSlots = Math.max(
                      slotCounts[idx] || 1,
                      members.length
                    );
                    const emptySlotsCount = Math.max(
                      0,
                      targetSlots - members.length
                    );

                    return (
                      <div
                        key={potNum}
                        className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#FFFBF4]"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-xs font-extrabold ${getPotBadgeColor(
                              potNum
                            )}`}
                          >
                            Bombo {potNum}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {members.length}/{slotCounts[idx] || 0}
                          </span>
                        </div>

                        {isLastPot && unassignedParticipants.length > 0 && (
                          <p className="mb-2 flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-[#CCFF00] classic:text-[#D46F4D]">
                            <Sparkles className="h-3 w-3" />
                            <span>Se completa automáticamente con los restantes</span>
                          </p>
                        )}

                        <div className="space-y-1.5">
                          {/* Ranuras llenas */}
                          {members.map((player) => (
                            <div
                              key={player.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 dark:border-white/10 dark:bg-[#141923] classic:border-[#1E4638]/25 classic:bg-[#EFE2CC]"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <Avatar
                                  name={player.name}
                                  url={resolveParticipantAvatar(player)}
                                  size="xs"
                                />
                                <span className="truncate text-xs font-bold text-slate-900 dark:text-white classic:text-[#1E4638]">
                                  {player.name}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveFromPot(player.id)}
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                                aria-label={`Quitar a ${player.name} del Bombo ${potNum}`}
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}

                          {/* Ranuras vacías con selector de disponibles */}
                          {Array.from({ length: emptySlotsCount }, (_, sIdx) => (
                            <select
                              key={`empty-${potNum}-${sIdx}`}
                              value=""
                              disabled={unassignedParticipants.length === 0}
                              onChange={(e) =>
                                handleAssignToPot(e.target.value, potNum)
                              }
                              className="min-h-[38px] w-full rounded-xl border border-dashed border-slate-300 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-600 focus:border-emerald-500 focus:outline-none disabled:opacity-45 dark:border-white/15 dark:bg-[#141923]/60 dark:text-slate-300"
                            >
                              <option value="">
                                + Elegir jugador ({members.length + sIdx + 1})
                              </option>
                              {unassignedParticipants.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          ))}

                          {/* Botón extra si quiere agregar más a este bombo */}
                          {emptySlotsCount === 0 &&
                            unassignedParticipants.length > 0 && (
                              <select
                                value=""
                                onChange={(e) =>
                                  handleAssignToPot(e.target.value, potNum)
                                }
                                className="min-h-[34px] w-full rounded-xl border border-dashed border-slate-200 bg-transparent px-2.5 py-1 text-[11px] font-semibold text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-white/10"
                              >
                                <option value="">+ Agregar otro al Bombo {potNum}</option>
                                {unassignedParticipants.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer fijo siempre visible en celular */}
        {view === 'form' && (
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4 dark:border-white/[0.08] dark:bg-[#141923] classic:border-t-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
            <button
              type="button"
              disabled={saving}
              onClick={() => setView('list')}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 sm:flex-none dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="pot-sets-form"
              disabled={saving}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-sm hover:bg-emerald-700 disabled:opacity-60 sm:flex-none dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8] classic:shadow-[2px_2px_0_#1E4638]"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? 'Guardando...' : 'Guardar Bombos'}</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}