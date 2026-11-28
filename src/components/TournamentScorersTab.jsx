import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Award,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import {
  INDIVIDUAL_STATS_CATALOG,
  getEnabledStatsFromConfig,
  getStatMeta,
} from '../utils/playerStatsUtils';
import Avatar from './Avatar';
import { useToast } from './ToastProvider';
import WhatsAppShareButton from './WhatsAppShareButton';

export default function TournamentScorersTab({
  tournament,
  subtournament = null,
  participants = [],
  participantMap = new Map(),
  isAdmin = false,
  currentUserId,
  onTournamentUpdated,
  onSubtournamentUpdated,
}) {
  const toast = useToast();
  const isSubtournament = Boolean(subtournament?.id);
  const targetRecord = isSubtournament ? subtournament : tournament;
  const tableName = isSubtournament
    ? 'subtournament_player_stats'
    : 'tournament_player_stats';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [busyKey, setBusyKey] = useState(null);

  // Formulario rápido para agregar jugador manual
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTeam, setNewTeam] = useState('');
  const [addingRow, setAddingRow] = useState(false);

  const enabledStats = useMemo(
    () =>
      getEnabledStatsFromConfig(targetRecord?.config, {
        fallbackAllIfLegacyMode: !isSubtournament,
      }),
    [targetRecord?.config, isSubtournament]
  );

  const fetchStats = useCallback(async () => {
    if (!supabase || !targetRecord?.id) return;
    setError('');
    try {
      let query = supabase
        .from(tableName)
        .select('*')
        .order('goals', { ascending: false })
        .order('assists', { ascending: false })
        .order('player_name', { ascending: true });

      if (isSubtournament) {
        query = query.eq('subtournament_id', subtournament.id);
      } else {
        query = query.eq('tournament_id', tournament.id);
      }

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;
      setRows(data || []);
    } catch (err) {
      setError(
        err?.message || 'No se pudieron cargar las estadísticas individuales.'
      );
    } finally {
      setLoading(false);
    }
  }, [tableName, targetRecord?.id, isSubtournament, subtournament?.id, tournament?.id]);

  useEffect(() => {
    setLoading(true);
    fetchStats();
  }, [fetchStats]);

  // Realtime
  useEffect(() => {
    if (!supabase || !targetRecord?.id) return;
    const filterCol = isSubtournament ? 'subtournament_id' : 'tournament_id';
    const channel = supabase
      .channel(`player-stats-${tableName}-${targetRecord.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: tableName,
          filter: `${filterCol}=eq.${targetRecord.id}`,
        },
        () => {
          fetchStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tableName, targetRecord?.id, isSubtournament, fetchStats]);

  async function handleToggleEnabledStat(statId) {
    if (!isAdmin || !targetRecord) return;
    setSavingConfig(true);
    setError('');

    const nextEnabled = enabledStats.includes(statId)
      ? enabledStats.filter((id) => id !== statId)
      : [...enabledStats, statId];

    const nextConfig = {
      ...(targetRecord.config || {}),
      enabled_stats: nextEnabled,
      ...(!isSubtournament && nextEnabled.length > 0
        ? { player_stats_mode: targetRecord.config?.player_stats_mode || 'all_participants' }
        : {}),
    };

    try {
      const parentTable = isSubtournament ? 'subtournaments' : 'tournaments';
      const { data: updated, error: updErr } = await supabase
        .from(parentTable)
        .update({ config: nextConfig })
        .eq('id', targetRecord.id)
        .select()
        .single();

      if (updErr) throw updErr;

      if (isSubtournament) {
        onSubtournamentUpdated?.(updated);
      } else {
        onTournamentUpdated?.(updated);
      }

      // Si activamos la primera estadística y no hay filas aún, sincronizamos participantes
      if (nextEnabled.length > 0 && rows.length === 0 && participants.length > 0) {
        await handleSyncParticipants(true);
      }
    } catch (err) {
      setError(err?.message || 'No se pudo actualizar las estadísticas activas.');
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleSyncParticipants(silent = false) {
    if (!isAdmin || !targetRecord) return;
    setSyncing(true);
    setError('');
    try {
      const existingPIds = new Set(
        rows.map((r) => r.participant_id).filter(Boolean)
      );
      const missing = participants.filter((p) => !existingPIds.has(p.id));

      if (missing.length > 0) {
        const payloads = missing.map((p) => ({
          tournament_id: isSubtournament
            ? subtournament.tournament_id
            : tournament.id,
          ...(isSubtournament ? { subtournament_id: subtournament.id } : {}),
          participant_id: p.id,
          player_name: p.name,
          team_name: null,
          goals: 0,
          assists: 0,
          yellow_cards: 0,
          red_cards: 0,
          clean_sheets: 0,
        }));

        const { error: insErr } = await supabase.from(tableName).insert(payloads);
        if (insErr) throw insErr;
      }

      await fetchStats();
      if (!silent) toast.success('Participantes sincronizados');
    } catch (err) {
      if (!silent) {
        setError(err?.message || 'No se pudo sincronizar los participantes.');
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleDeltaStat(row, field, delta) {
    if (!isAdmin || !row) return;
    const key = `${row.id}-${field}`;
    setBusyKey(key);

    const prevVal = Number(row[field] || 0);
    const nextVal = Math.max(0, prevVal + delta);
    if (nextVal === prevVal) {
      setBusyKey(null);
      return;
    }

    setRows((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, [field]: nextVal } : item
      )
    );

    try {
      const { data, error: updErr } = await supabase
        .from(tableName)
        .update({ [field]: nextVal })
        .eq('id', row.id)
        .select()
        .single();

      if (updErr) throw updErr;
      setRows((prev) =>
        prev.map((item) => (item.id === row.id ? data : item))
      );
    } catch (err) {
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, [field]: prevVal } : item
        )
      );
      toast.error(err?.message || 'No se pudo actualizar el valor.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAddManualPlayer(e) {
    e.preventDefault();
    if (!isAdmin || !targetRecord) return;

    const cleanName = newName.trim();
    if (!cleanName) return;

    setAddingRow(true);
    setError('');
    try {
      const payload = {
        tournament_id: isSubtournament
          ? subtournament.tournament_id
          : tournament.id,
        ...(isSubtournament ? { subtournament_id: subtournament.id } : {}),
        participant_id: null,
        player_name: cleanName,
        team_name: newTeam.trim() || null,
        goals: 0,
        assists: 0,
        yellow_cards: 0,
        red_cards: 0,
        clean_sheets: 0,
      };

      const { data, error: insErr } = await supabase
        .from(tableName)
        .insert(payload)
        .select()
        .single();

      if (insErr) throw insErr;
      setRows((prev) => [...prev, data]);
      setNewName('');
      setNewTeam('');
      setShowAddForm(false);
      toast.success(`"${cleanName}" agregado`);
    } catch (err) {
      setError(err?.message || 'No se pudo agregar al jugador.');
    } finally {
      setAddingRow(false);
    }
  }

  async function handleDeleteRow(row) {
    if (!isAdmin || !row) return;
    setBusyKey(`del-${row.id}`);
    try {
      const { error: delErr } = await supabase
        .from(tableName)
        .delete()
        .eq('id', row.id);
      if (delErr) throw delErr;
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast.info(`"${row.player_name}" eliminado`);
    } catch (err) {
      toast.error(err?.message || 'No se pudo eliminar.');
    } finally {
      setBusyKey(null);
    }
  }

  const missingParticipantsCount = useMemo(() => {
    const existingPIds = new Set(
      rows.map((r) => r.participant_id).filter(Boolean)
    );
    return participants.filter((p) => !existingPIds.has(p.id)).length;
  }, [rows, participants]);

  const filteredBaseRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.player_name.toLowerCase().includes(q) ||
        (r.team_name || '').toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  function buildWhatsAppTextForStat(statMeta) {
    const scopeName = targetRecord?.name || 'Torneo';
    const lines = [
      `${statMeta.emoji} *${scopeName}* — ${statMeta.tableTitle}`,
      '',
    ];
    const top = [...rows]
      .filter((r) => Number(r[statMeta.field] || 0) > 0)
      .sort((a, b) => Number(b[statMeta.field] || 0) - Number(a[statMeta.field] || 0))
      .slice(0, 15);

    if (top.length === 0) {
      lines.push('Todavía no hay registros cargados.');
    } else {
      top.forEach((r, idx) => {
        const medal =
          idx === 0 ? '🥇 ' : idx === 1 ? '🥈 ' : idx === 2 ? '🥉 ' : `${idx + 1}. `;
        const teamText = r.team_name ? ` (${r.team_name})` : '';
        lines.push(
          `${medal}*${r.player_name}*${teamText} — *${r[statMeta.field]}* ${statMeta.shortLabel}`
        );
      });
    }
    return lines.join('\n');
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-14 text-sm font-semibold text-slate-500 dark:text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-500" />
        <span>Cargando estadísticas individuales...</span>
      </div>
    );
  }

  // Si no hay ninguna estadística habilitada todavía
  if (enabledStats.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <Award className="h-4 w-4 text-emerald-500" />
            <span>Estadísticas Individuales</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Activá las métricas que quieras registrar. Cada métrica tendrá su propia tabla dedicada.'
              : 'El administrador todavía no habilitó el registro de estadísticas individuales.'}
          </p>
        </div>

        {isAdmin && (
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/75 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <p className="mb-3 text-xs font-bold text-slate-700 dark:text-slate-200">
              Elegí qué estadísticas habilitar:
            </p>
            <div className="flex flex-wrap gap-2">
              {INDIVIDUAL_STATS_CATALOG.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  disabled={savingConfig}
                  onClick={() => handleToggleEnabledStat(st.id)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span>{st.emoji}</span>
                  <span>Activar {st.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Cabecera y acciones */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <Award className="h-4 w-4 text-emerald-500 dark:text-[#CCFF00] classic:text-[#D46F4D]" />
            <span>
              {enabledStats.length === 1
                ? getStatMeta(enabledStats[0]).tableTitle
                : 'Estadísticas Individuales'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {enabledStats.length === 1
              ? 'Tabla individual activa para esta competencia'
              : `${enabledStats.length} tablas activas separadas por estadística`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                disabled={syncing}
                onClick={() => handleSyncParticipants(false)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  missingParticipantsCount > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                />
                <span>
                  {missingParticipantsCount > 0
                    ? `Sincronizar (+${missingParticipantsCount})`
                    : 'Sincronizar'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>+ Jugador</span>
              </button>

              <button
                type="button"
                onClick={() => setShowConfigPanel((prev) => !prev)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  showConfigPanel
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-[#CCFF00] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>Métricas</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Panel de configuración de métricas activas */}
      <AnimatePresence>
        {isAdmin && showConfigPanel && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Activar o desactivar tablas de estadísticas
              </p>
              <div className="flex flex-wrap gap-2">
                {INDIVIDUAL_STATS_CATALOG.map((st) => {
                  const active = enabledStats.includes(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={savingConfig}
                      onClick={() => handleToggleEnabledStat(st.id)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-600 text-white dark:border-[#CCFF00] dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-[#1E4638] classic:bg-[#1E4638] classic:text-[#FBF5E8]'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <span>{st.emoji}</span>
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Formulario rápido para agregar jugador manual */}
      <AnimatePresence>
        {isAdmin && showAddForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleAddManualPlayer}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 sm:flex-row dark:border-slate-800 dark:bg-slate-900/60">
              <input
                type="text"
                required
                maxLength={50}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre del jugador *"
                className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                maxLength={40}
                value={newTeam}
                onChange={(e) => setNewTeam(e.target.value)}
                placeholder="Equipo (opcional)"
                className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={addingRow}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {addingRow ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Agregar</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {rows.length > 4 && (
        <div className="relative sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar jugador..."
            className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      )}

      {/* UNA TABLA GRANDE DEDICADA POR CADA ESTADÍSTICA HABILITADA */}
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
          Todavía no hay jugadores cargados en la tabla.{' '}
          {isAdmin
            ? 'Tocá "Sincronizar" para traer a todos los participantes en 0 o "+ Jugador".'
            : ''}
        </div>
      ) : (
        <div className="space-y-6">
          {enabledStats.map((statId) => {
            const meta = getStatMeta(statId);
            const sortedRows = [...filteredBaseRows].sort((a, b) => {
              const diff = Number(b[meta.field] || 0) - Number(a[meta.field] || 0);
              if (diff !== 0) return diff;
              return a.player_name.localeCompare(b.player_name, 'es');
            });

            return (
              <div
                key={statId}
                className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]"
              >
                {/* Header de la tabla individual */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/85 px-4 py-3 dark:border-white/[0.08] dark:bg-[#0B0E14]/70 classic:border-b-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                  <div className="flex items-center gap-2">
                    <span className="text-lg leading-none">{meta.emoji}</span>
                    <h3 className="text-sm font-black tracking-tight text-slate-900 uppercase dark:text-white classic:text-[#1E4638]">
                      {meta.tableTitle}
                    </h3>
                  </div>

                  <WhatsAppShareButton
                    compact
                    label="WhatsApp"
                    getText={() => buildWhatsAppTextForStat(meta)}
                  />
                </div>

                {/* Filas grandes */}
                <div className="divide-y divide-slate-100 dark:divide-white/[0.06] classic:divide-[#1E4638]/15">
                  {sortedRows.map((row, idx) => {
                    const value = Number(row[meta.field] || 0);
                    const linkedParticipant = row.participant_id
                      ? participantMap.get(row.participant_id)
                      : null;
                    const isMine =
                      Boolean(currentUserId) &&
                      linkedParticipant?.user_id === currentUserId;
                    const isBusy = busyKey === `${row.id}-${meta.field}`;

                    return (
                      <div
                        key={`${statId}-${row.id}`}
                        className={`flex items-center justify-between gap-3 px-4 py-3 transition ${
                          isMine
                            ? 'bg-emerald-50/60 dark:bg-[#CCFF00]/[0.07] classic:bg-[#EFE2CC]/75'
                            : 'hover:bg-slate-50/60 dark:hover:bg-white/[0.02]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black tabular-nums ${
                              idx === 0 && value > 0
                                ? 'podium-gold text-amber-900 dark:text-amber-200'
                                : idx === 1 && value > 0
                                ? 'podium-silver text-slate-800 dark:text-slate-200'
                                : idx === 2 && value > 0
                                ? 'podium-bronze text-orange-900 dark:text-orange-200'
                                : 'bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-slate-400'
                            }`}
                          >
                            {idx + 1}
                          </span>

                          <Avatar
                            name={row.player_name}
                            url={
                              linkedParticipant
                                ? resolveParticipantAvatar(linkedParticipant)
                                : null
                            }
                            size="sm"
                            highlight={isMine}
                          />

                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-slate-900 sm:text-base dark:text-white classic:text-[#1E4638]">
                              {row.player_name}
                            </p>
                            {row.team_name && (
                              <p className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {row.team_name}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                          {isAdmin && (
                            <motion.button
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              disabled={isBusy || value <= 0}
                              onClick={() => handleDeltaStat(row, meta.field, -1)}
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-35 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                              aria-label={`Restar 1 ${meta.shortLabel} a ${row.player_name}`}
                            >
                              <Minus className="h-4 w-4" />
                            </motion.button>
                          )}

                          <span
                            className={`min-w-[2.5rem] text-center font-mono text-2xl font-black tabular-nums sm:text-3xl ${meta.accentText}`}
                          >
                            {value}
                          </span>

                          {isAdmin && (
                            <motion.button
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeltaStat(row, meta.field, 1)}
                              className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8]"
                              aria-label={`Sumar 1 ${meta.shortLabel} a ${row.player_name}`}
                            >
                              <Plus className="h-4 w-4 stroke-[2.5]" />
                            </motion.button>
                          )}

                          {isAdmin && !row.participant_id && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row)}
                              className="ml-1 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                              title="Eliminar jugador manual"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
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
  );
}