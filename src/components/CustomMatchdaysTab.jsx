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
    <div className="space-y-4">
      {/* Barra superior compacta: filtro de categoría (si hay) + acciones rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {distinctCategories.length > 0 && (
            <div className="relative inline-flex items-center">
              <Tag className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400 dark:text-slate-500 classic:text-[#446055]" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filtrar por categoría"
                className="min-h-[34px] appearance-none rounded-xl border border-slate-200/90 bg-white/80 py-1 pr-7 pl-8 text-xs font-bold text-slate-700 transition focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-[#141923] dark:text-slate-200 dark:focus:border-[#CCFF00] classic:border-[#184234]/20 classic:bg-[#FFFDF8] classic:text-[#132E25]"
              >
                <option value="all">Todas las categorías</option>
                {distinctCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2.5 text-[10px] text-slate-400">
                ▾
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPotManager}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-300 classic:border-[#C68B2C]/35 classic:bg-[#C68B2C]/15 classic:text-[#7A5212]"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Bombos ({potSets.length})</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              disabled={addingMatchday}
              onClick={handleAddMatchday}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#184234] classic:text-[#FFFDF8]"
            >
              {addingMatchday ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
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
        <div className="border-y border-dashed border-slate-200 px-6 py-12 text-center dark:border-white/10 classic:rounded-2xl classic:border classic:border-[#184234]/20 classic:bg-white/85">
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
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 dark:bg-[#CCFF00] dark:text-[#0B0E14]"
            >
              <Plus className="h-4 w-4" />
              <span>Crear Jornada 1</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Navegador grande 1 a 1 de la Jornada Seleccionada */}
          {activeMatchday && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-y border-slate-200/80 py-3 dark:border-white/[0.08] classic:rounded-2xl classic:border classic:border-[#184234]/15 classic:bg-white/88 classic:px-3 classic:shadow-2xs classic:backdrop-blur-xs">
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() =>
                    activeIdx > 0 && setActiveMatchdayId(matchdays[activeIdx - 1].id)
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white/80 text-slate-700 transition hover:bg-slate-50 disabled:opacity-30 dark:border-white/10 dark:bg-[#141923] dark:text-slate-200 classic:border-[#184234]/20 classic:bg-[#FFFDF8] classic:text-[#132E25]"
                  aria-label="Jornada anterior"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <div className="min-w-0 flex-1 text-center">
                  {isAdmin && editingName ? (
                    <form
                      onSubmit={handleSaveMatchdayName}
                      className="flex items-center justify-center gap-1.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        maxLength={50}
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        placeholder="Nombre de la jornada..."
                        className="min-h-[38px] w-full max-w-[220px] rounded-xl border border-emerald-400 bg-white px-3 py-1 text-center text-sm font-extrabold text-slate-900 focus:outline-none dark:bg-[#141923] dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={savingName}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 dark:bg-[#CCFF00] dark:text-[#0B0E14]"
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
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                        aria-label="Cancelar"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-col items-center">
                      <div className="flex max-w-full items-center justify-center gap-1.5">
                        <h3 className="truncate text-xl font-black tracking-tight text-slate-900 uppercase sm:text-2xl dark:text-white classic:text-[#132E25]">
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
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white classic:text-[#446055]"
                            aria-label={`Renombrar ${activeMatchday.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center justify-center gap-2 text-[11px] font-bold text-slate-500 tabular-nums dark:text-slate-400 classic:text-[#446055]">
                        <span className="rounded-full bg-slate-200/80 px-2 py-0.5 font-mono text-[10px] font-black text-slate-700 dark:bg-white/10 dark:text-slate-200 classic:bg-[#184234]/12 classic:text-[#132E25]">
                          {(activeIdx >= 0 ? activeIdx : 0) + 1} / {matchdays.length}
                        </span>
                        <span>
                          {mdSubs.length}{' '}
                          {mdSubs.length === 1 ? 'subtorneo' : 'subtorneos'}
                          {mdSubs.length > 0 ? ` · ${completedSubsCount} fin.` : ''}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={activeIdx < 0 || activeIdx >= matchdays.length - 1}
                  onClick={() =>
                    activeIdx >= 0 &&
                    activeIdx < matchdays.length - 1 &&
                    setActiveMatchdayId(matchdays[activeIdx + 1].id)
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white/80 text-slate-700 transition hover:bg-slate-50 disabled:opacity-30 dark:border-white/10 dark:bg-[#141923] dark:text-slate-200 classic:border-[#184234]/20 classic:bg-[#FFFDF8] classic:text-[#132E25]"
                  aria-label="Jornada siguiente"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Acciones de admin de la jornada activa */}
              {isAdmin && (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateSubModalMatchday(activeMatchday)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700 transition hover:bg-emerald-100 dark:border-[#CCFF00]/30 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] classic:border-[#C85A38]/30 classic:bg-[#C85A38] classic:text-[#FFFDF8]"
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
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/15"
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

              {/* Lista moderna full-width de subtorneos de la jornada activa (sin tarjetas) */}
              <div>
                {mdSubs.length === 0 ? (
                  <div className="border-y border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400 classic:rounded-2xl classic:border classic:border-[#184234]/20 classic:bg-white/85 classic:text-[#2F4B40]">
                    {categoryFilter !== 'all'
                      ? `No hay subtorneos de "${categoryFilter}" en ${activeMatchday.name}.`
                      : isAdmin
                      ? `No hay subtorneos en ${activeMatchday.name}. Tocá "+ Crear Subtorneo" arriba.`
                      : `Sin subtorneos cargados en ${activeMatchday.name}.`}
                  </div>
                ) : (
                  <div className="-mx-3 divide-y divide-slate-200/80 border-y border-slate-200/80 sm:mx-0 dark:divide-white/[0.07] dark:border-white/[0.08] classic:divide-[#184234]/12 classic:border-[#184234]/15">
                    {mdSubs.map((sub) => {
                      const formatMeta = getSubtournamentFormatMeta(sub.format, sub.config);
                      const subCategory = getSubtournamentCategory(sub);
                      const entries = entriesBySubId.get(sub.id) || [];
                      const isTeamBased = Boolean(sub.config?.is_team_based);
                      const isDone = sub.status === 'completed';
                      const needsTeamSetup = isTeamBased && entries.length === 0;
                      const winnerEntry = isDone
                        ? entries.find((e) => e.final_rank === 1)
                        : null;

                      const statusBarClass = isDone
                        ? 'bg-emerald-500 dark:bg-[#CCFF00] classic:bg-[#184234]'
                        : needsTeamSetup
                        ? 'bg-amber-400 classic:bg-[#C68B2C]'
                        : 'bg-sky-500 dark:bg-blue-400 classic:bg-[#C85A38]';

                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => onSelectSubtournament(sub.id)}
                          className="group relative flex w-full items-center justify-between gap-3 bg-white/60 px-4 py-3.5 text-left transition-colors hover:bg-white active:bg-slate-50 sm:px-5 sm:py-4 dark:bg-white/[0.02] dark:hover:bg-white/[0.05] classic:bg-white/65 classic:hover:bg-white/95"
                        >
                          {/* Indicador lateral de estado */}
                          <span
                            aria-hidden="true"
                            className={`absolute inset-y-0 left-0 w-1 transition-all duration-200 group-hover:w-1.5 ${statusBarClass}`}
                          />

                          <div className="min-w-0 flex-1 pl-1">
                            <div className="mb-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${formatMeta.badgeClass}`}
                              >
                                {formatMeta.label}
                              </span>

                              {Number(sub.config?.points_weight) > 0 &&
                                Math.abs(Number(sub.config.points_weight) - 1) > 0.001 && (
                                  <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-black text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                                    x{Number(sub.config.points_weight)}
                                  </span>
                                )}

                              {subCategory && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300">
                                  <Tag className="h-2.5 w-2.5" />
                                  <span>{subCategory}</span>
                                </span>
                              )}

                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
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

                            <h4 className="truncate text-base font-black tracking-tight text-slate-900 transition-colors group-hover:text-emerald-700 sm:text-lg dark:text-white dark:group-hover:text-[#CCFF00] classic:text-[#132E25] classic:group-hover:text-[#C85A38]">
                              {sub.name}
                            </h4>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 classic:text-[#425E53]">
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Users className="h-3.5 w-3.5 text-slate-400" />
                                <span>
                                  {needsTeamSetup
                                    ? 'Falta sortear equipos'
                                    : `${entries.length} ${
                                        isTeamBased ? 'equipos' : 'jugadores'
                                      }`}
                                </span>
                              </span>

                              {winnerEntry && (
                                <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300 classic:text-[#7A4F0D]">
                                  <Trophy className="h-3.5 w-3.5" />
                                  <span>
                                    1.º {winnerEntry.entry_name} (+
                                    {winnerEntry.points_awarded} pts)
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5 text-emerald-600 dark:text-[#CCFF00] classic:text-[#C85A38]">
                            <span className="hidden text-xs font-extrabold uppercase sm:inline">
                              Abrir
                            </span>
                            <ChevronRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" />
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