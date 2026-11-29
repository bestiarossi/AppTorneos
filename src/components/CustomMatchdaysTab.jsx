import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Tag,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  getSubtournamentCategory,
  getSubtournamentFormatMeta,
} from '../utils/customTournamentEngine';
import CreateSubtournamentModal from './CreateSubtournamentModal';
import SubtournamentDetailView from './SubtournamentDetailView';

export default function CustomMatchdaysTab({
  tournament,
  participants,
  matchdays,
  subtournaments,
  subEntries,
  subEntryMembers,
  subMatches,
  subEliminations,
  potSets,
  potAssignments,
  isPotModalOpen,
  participantMap,
  isAdmin,
  currentUserId,
  selectedSubtournamentId,
  onSelectSubtournament,
  onOpenPotManager,
  onBroadcastLiveDraw,
  onRefreshCustomData,
}) {
  const [activeMatchdayId, setActiveMatchdayId] = useState(null);
  const [addingMatchday, setAddingMatchday] = useState(false);
  const [deletingMatchdayId, setDeletingMatchdayId] = useState(null);
  const [createSubModalMatchday, setCreateSubModalMatchday] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [error, setError] = useState('');

  // Edición de nombre de jornada
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);

  // Mantener seleccionada una jornada válida (por defecto la última creada o la activa)
  useEffect(() => {
    if (matchdays.length === 0) {
      setActiveMatchdayId(null);
      return;
    }
    if (
      !activeMatchdayId ||
      !matchdays.some((md) => md.id === activeMatchdayId)
    ) {
      // Elegimos la primera jornada con subtorneos activos, o la última jornada si todas están cerradas/vacías
      const activeMd =
        matchdays.find((md) =>
          subtournaments.some(
            (s) => s.matchday_id === md.id && s.status !== 'completed'
          )
        ) || matchdays[matchdays.length - 1];
      setActiveMatchdayId(activeMd.id);
    }
  }, [matchdays, activeMatchdayId, subtournaments]);

  useEffect(() => {
    setEditingName(false);
  }, [activeMatchdayId]);

  const distinctCategories = useMemo(() => {
    const map = new Map();
    subtournaments.forEach((s) => {
      const cat = getSubtournamentCategory(s);
      if (!cat) return;
      const key = cat.toLowerCase();
      if (!map.has(key)) map.set(key, cat);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'es'));
  }, [subtournaments]);

  const selectedSubtournament =
    subtournaments.find((s) => s.id === selectedSubtournamentId) || null;

  if (selectedSubtournament) {
    const subMatchday =
      matchdays.find((m) => m.id === selectedSubtournament.matchday_id) || null;
    const entries = subEntries.filter(
      (e) => e.subtournament_id === selectedSubtournament.id
    );
    const entryIdsSet = new Set(entries.map((e) => e.id));
    const entryMembers = subEntryMembers.filter((em) =>
      entryIdsSet.has(em.entry_id)
    );
    const matches = subMatches.filter(
      (m) => m.subtournament_id === selectedSubtournament.id
    );
    const eliminations = subEliminations.filter(
      (el) => el.subtournament_id === selectedSubtournament.id
    );

    return (
      <SubtournamentDetailView
        tournamentName={tournament.name}
        subtournament={selectedSubtournament}
        matchday={subMatchday}
        entries={entries}
        entryMembers={entryMembers}
        subMatches={matches}
        subEliminations={eliminations}
        participants={participants}
        potSets={potSets}
        potAssignments={potAssignments}
        participantMap={participantMap}
        existingCategories={distinctCategories}
        isAdmin={isAdmin}
        currentUserId={currentUserId}
        onOpenPotManager={onOpenPotManager}
        onBroadcastLiveDraw={onBroadcastLiveDraw}
        onBack={() => onSelectSubtournament(null)}
        onRefreshData={onRefreshCustomData}
        onSubtournamentDeleted={async () => {
          onSelectSubtournament(null);
          await onRefreshCustomData();
        }}
      />
    );
  }

  async function handleAddMatchday() {
    if (!isAdmin) return;
    setError('');
    setAddingMatchday(true);

    try {
      const nextNumber =
        matchdays.reduce(
          (max, md) => Math.max(max, md.matchday_number),
          0
        ) + 1;

      const { data, error: insertError } = await supabase
        .from('custom_matchdays')
        .insert({
          tournament_id: tournament.id,
          matchday_number: nextNumber,
          name: `Jornada ${nextNumber}`,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setActiveMatchdayId(data.id);
      await onRefreshCustomData();
    } catch (err) {
      setError(err?.message || 'No se pudo agregar la jornada.');
    } finally {
      setAddingMatchday(false);
    }
  }

  async function handleSaveMatchdayName(e) {
    e?.preventDefault?.();
    if (!isAdmin || !activeMatchday) return;
    const clean = nameDraft.trim();
    if (!clean) {
      setError('El nombre de la jornada no puede estar vacío.');
      return;
    }

    setSavingName(true);
    setError('');
    try {
      const { error: updErr } = await supabase
        .from('custom_matchdays')
        .update({ name: clean })
        .eq('id', activeMatchday.id);

      if (updErr) throw updErr;
      setEditingName(false);
      await onRefreshCustomData();
    } catch (err) {
      setError(err?.message || 'No se pudo renombrar la jornada.');
    } finally {
      setSavingName(false);
    }
  }

  async function handleDeleteEmptyMatchday(matchdayId) {
    if (!isAdmin) return;
    setError('');
    setDeletingMatchdayId(matchdayId);

    try {
      const { error: deleteError } = await supabase
        .from('custom_matchdays')
        .delete()
        .eq('id', matchdayId);

      if (deleteError) throw deleteError;
      setActiveMatchdayId(null);
      await onRefreshCustomData();
    } catch (err) {
      setError(err?.message || 'No se pudo eliminar la jornada.');
    } finally {
      setDeletingMatchdayId(null);
    }
  }

  const entriesBySubId = new Map();
  subEntries.forEach((entry) => {
    if (!entriesBySubId.has(entry.subtournament_id)) {
      entriesBySubId.set(entry.subtournament_id, []);
    }
    entriesBySubId.get(entry.subtournament_id).push(entry);
  });

  const activeIdx = matchdays.findIndex((md) => md.id === activeMatchdayId);
  const activeMatchday =
    activeIdx >= 0 ? matchdays[activeIdx] : matchdays[0] || null;

  const allMdSubs = activeMatchday
    ? subtournaments.filter((s) => s.matchday_id === activeMatchday.id)
    : [];
  const mdSubs =
    categoryFilter === 'all'
      ? allMdSubs
      : allMdSubs.filter(
          (s) =>
            (getSubtournamentCategory(s) || '').toLowerCase() ===
            categoryFilter.toLowerCase()
        );
  const completedSubsCount = mdSubs.filter(
    (s) => s.status === 'completed'
  ).length;
  const canDeleteActiveMatchday =
    isAdmin && Boolean(activeMatchday) && allMdSubs.length === 0;

  return (
    <div className="space-y-5">
      {/* Cabecera superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
            Jornadas y Subtorneos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Seleccioná una jornada para ver y gestionar sus subtorneos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPotManager}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-300 classic:border-2 classic:border-[#1E4638] classic:bg-[#D9A441]/35 classic:text-[#1E4638]"
          >
            <Layers className="h-4 w-4" />
            <span>Bombos ({potSets.length})</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              disabled={addingMatchday}
              onClick={handleAddMatchday}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8]"
            >
              {addingMatchday ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>Nueva Jornada</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}

      {matchdays.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center dark:border-white/10 dark:bg-white/[0.02]">
          <Calendar className="mx-auto mb-3 h-8 w-8 text-slate-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Todavía no hay jornadas creadas
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Crea la Jornada 1 para empezar a agregar subtorneos y repartir puntos.'
              : 'El administrador todavía no inicializó las jornadas de este torneo.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              disabled={addingMatchday}
              onClick={handleAddMatchday}
              className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 dark:bg-[#CCFF00] dark:text-[#0B0E14]"
            >
              <Plus className="h-4 w-4" />
              <span>Crear Jornada 1</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Selector de Jornadas (tabs horizontales + flechas) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() =>
                activeIdx > 0 && setActiveMatchdayId(matchdays[activeIdx - 1].id)
              }
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-35 dark:border-white/10 dark:bg-[#141923] dark:text-slate-300 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#1E4638]"
              aria-label="Jornada anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex flex-1 gap-1.5 overflow-x-auto pb-1">
              {matchdays.map((md) => {
                const isSelected = activeMatchday?.id === md.id;
                const count = subtournaments.filter(
                  (s) => s.matchday_id === md.id
                ).length;

                return (
                  <button
                    key={md.id}
                    type="button"
                    onClick={() => setActiveMatchdayId(md.id)}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm dark:border-[#CCFF00] dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#1E4638] classic:text-[#FBF5E8]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-[#141923] dark:text-slate-300 classic:border-2 classic:border-[#1E4638]/40 classic:bg-[#FBF5E8] classic:text-[#1E4638]'
                    }`}
                  >
                    <span className="max-w-[140px] truncate">{md.name}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-black tabular-nums ${
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-[#0B0E14]/20 dark:text-[#0B0E14] classic:bg-[#D9A441] classic:text-[#1E4638]'
                          : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={activeIdx < 0 || activeIdx >= matchdays.length - 1}
              onClick={() =>
                activeIdx >= 0 &&
                activeIdx < matchdays.length - 1 &&
                setActiveMatchdayId(matchdays[activeIdx + 1].id)
              }
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-35 dark:border-white/10 dark:bg-[#141923] dark:text-slate-300 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#1E4638]"
              aria-label="Jornada siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Filtro por categoría */}
          {distinctCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`min-h-[34px] rounded-xl border px-3 py-1 text-xs font-bold transition ${
                  categoryFilter === 'all'
                    ? 'border-indigo-500 bg-indigo-600 text-white dark:border-[#CCFF00] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                }`}
              >
                Todas las categorías
              </button>
              {distinctCategories.map((cat) => {
                const active =
                  categoryFilter.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-3 py-1 text-xs font-bold transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-600 text-white dark:border-[#CCFF00] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                    }`}
                  >
                    <Tag className="h-3 w-3" />
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Tarjeta principal de la Jornada Seleccionada */}
          {activeMatchday && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
              {/* Header de la jornada activa + Renombrar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/90 px-4 py-3.5 sm:px-5 dark:border-white/[0.08] dark:bg-[#0B0E14]/70 classic:border-b-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                <div className="min-w-0 flex-1">
                  {isAdmin && editingName ? (
                    <form
                      onSubmit={handleSaveMatchdayName}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        autoFocus
                        maxLength={50}
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        placeholder="Nombre de la jornada..."
                        className="min-h-[40px] w-full max-w-xs rounded-xl border border-emerald-400 bg-white px-3 py-1.5 text-sm font-extrabold text-slate-900 focus:outline-none dark:bg-[#141923] dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={savingName}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 dark:bg-[#CCFF00] dark:text-[#0B0E14]"
                        aria-label="Guardar nombre de jornada"
                      >
                        {savingName ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={savingName}
                        onClick={() => setEditingName(false)}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                        aria-label="Cancelar"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black tracking-tight text-slate-900 uppercase sm:text-lg dark:text-white classic:text-[#1E4638]">
                        {activeMatchday.name}
                      </h3>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setNameDraft(activeMatchday.name);
                            setEditingName(true);
                          }}
                          title="Cambiar nombre de la jornada"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                          aria-label={`Renombrar ${activeMatchday.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                        {mdSubs.length}{' '}
                        {mdSubs.length === 1 ? 'subtorneo' : 'subtorneos'}
                      </span>

                      {mdSubs.length > 0 && (
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-[#CCFF00] classic:text-[#315E4E]">
                          · {completedSubsCount} finalizados
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCreateSubModalMatchday(activeMatchday)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-700 transition hover:bg-emerald-100 dark:border-[#CCFF00]/30 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Crear Subtorneo</span>
                    </button>

                    {canDeleteActiveMatchday && (
                      <button
                        type="button"
                        disabled={deletingMatchdayId === activeMatchday.id}
                        onClick={() =>
                          handleDeleteEmptyMatchday(activeMatchday.id)
                        }
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/15"
                        title="Eliminar jornada vacía"
                        aria-label={`Eliminar ${activeMatchday.name}`}
                      >
                        {deletingMatchdayId === activeMatchday.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Lista grande de subtorneos de la jornada activa */}
              <div className="p-4 sm:p-5">
                {mdSubs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
                    {categoryFilter !== 'all'
                      ? `No hay subtorneos de "${categoryFilter}" en ${activeMatchday.name}.`
                      : isAdmin
                      ? `No hay subtorneos en ${activeMatchday.name}. Tocá "+ Crear Subtorneo" arriba.`
                      : `Sin subtorneos cargados en ${activeMatchday.name}.`}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {mdSubs.map((sub) => {
                      const formatMeta = getSubtournamentFormatMeta(sub.format);
                      const subCategory = getSubtournamentCategory(sub);
                      const entries = entriesBySubId.get(sub.id) || [];
                      const isTeamBased = Boolean(sub.config?.is_team_based);
                      const isDone = sub.status === 'completed';
                      const needsTeamSetup = isTeamBased && entries.length === 0;
                      const winnerEntry = isDone
                        ? entries.find((e) => e.final_rank === 1)
                        : null;

                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => onSelectSubtournament(sub.id)}
                          className="group flex min-h-[124px] flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-left transition hover:border-emerald-400 hover:bg-white hover:shadow-md dark:border-white/[0.08] dark:bg-[#0B0E14] dark:hover:border-[#CCFF00]/60 classic:border-2 classic:border-[#1E4638] classic:bg-[#FFFBF4] classic:hover:shadow-[3px_3px_0_#1E4638]"
                        >
                          <div>
                            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${formatMeta.badgeClass}`}
                                >
                                  {formatMeta.label}
                                </span>

                                {subCategory && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300">
                                    <Tag className="h-2.5 w-2.5" />
                                    <span>{subCategory}</span>
                                  </span>
                                )}
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  isDone
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                    : needsTeamSetup
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                    : 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300'
                                }`}
                              >
                                {isDone && <CheckCircle2 className="h-3 w-3" />}
                                <span>
                                  {isDone
                                    ? 'Finalizado'
                                    : needsTeamSetup
                                    ? 'Armar equipos'
                                    : 'En juego'}
                                </span>
                              </span>
                            </div>

                            <h4 className="text-base font-black text-slate-900 transition-colors group-hover:text-emerald-700 dark:text-white dark:group-hover:text-[#CCFF00] classic:text-[#1E4638]">
                              {sub.name}
                            </h4>

                            {winnerEntry && (
                              <p className="mt-1.5 flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                                <Trophy className="h-3.5 w-3.5" />
                                <span>
                                  1.º {winnerEntry.entry_name} (+
                                  {winnerEntry.points_awarded} pts)
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Users className="h-3.5 w-3.5 text-slate-400" />
                              <span>
                                {needsTeamSetup
                                  ? 'Falta sortear equipos'
                                  : `${entries.length} ${
                                      isTeamBased ? 'equipos' : 'jugadores'
                                    }`}
                              </span>
                            </span>

                            <span className="inline-flex items-center gap-0.5 font-extrabold text-emerald-600 dark:text-[#CCFF00] classic:text-[#D46F4D]">
                              <span>Abrir</span>
                              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <CreateSubtournamentModal
        isOpen={Boolean(createSubModalMatchday)}
        matchday={createSubModalMatchday}
        tournamentId={tournament.id}
        participants={participants}
        potSets={potSets}
        potAssignments={potAssignments}
        existingCategories={distinctCategories}
        disableEscape={Boolean(isPotModalOpen)}
        onOpenPotManager={onOpenPotManager}
        onClose={() => setCreateSubModalMatchday(null)}
        onCreated={async (createdSubId) => {
          await onRefreshCustomData();
          onSelectSubtournament(createdSubId);
        }}
      />
    </div>
  );
}