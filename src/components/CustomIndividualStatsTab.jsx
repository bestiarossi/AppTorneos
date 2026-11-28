import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, ChevronDown, Tag } from 'lucide-react';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import { getSubtournamentCategory } from '../utils/customTournamentEngine';
import {
  VALID_STAT_IDS,
  getEnabledStatsFromConfig,
  getStatMeta,
} from '../utils/playerStatsUtils';
import Avatar from './Avatar';
import WhatsAppShareButton from './WhatsAppShareButton';

export default function CustomIndividualStatsTab({
  tournament,
  participants = [],
  matchdays = [],
  subtournaments = [],
  subPlayerStats = [],
  currentUserId,
}) {
  const [expandedKey, setExpandedKey] = useState(null);

  const participantMap = useMemo(
    () => new Map(participants.map((p) => [p.id, p])),
    [participants]
  );

  const matchdayMap = useMemo(
    () => new Map(matchdays.map((md) => [md.id, md])),
    [matchdays]
  );

  // Construir categorías que tengan al menos 1 subtorneo con al menos 1 estadística individual activada
  const categoryStatGroups = useMemo(() => {
    const groupsMap = new Map();

    subtournaments.forEach((sub) => {
      const enabled = getEnabledStatsFromConfig(sub.config);
      if (enabled.length === 0) return;

      const rawCat = getSubtournamentCategory(sub) || 'General';
      const catKey = rawCat.toLowerCase();

      if (!groupsMap.has(catKey)) {
        groupsMap.set(catKey, {
          key: catKey,
          name: rawCat,
          enabledStatsSet: new Set(),
          subIds: new Set(),
          subsById: new Map(),
        });
      }

      const grp = groupsMap.get(catKey);
      enabled.forEach((stId) => grp.enabledStatsSet.add(stId));
      grp.subIds.add(sub.id);
      grp.subsById.set(sub.id, sub);
    });

    const result = [];

    groupsMap.forEach((grp) => {
      // Ordenar stats según orden del catálogo
      const orderedStats = VALID_STAT_IDS.filter((id) =>
        grp.enabledStatsSet.has(id)
      );

      // Filtrar filas de subPlayerStats que pertenecen a subtorneos de esta categoría
      const catRows = (subPlayerStats || []).filter((r) =>
        grp.subIds.has(r.subtournament_id)
      );

      // Por cada estadística activa en esta categoría, sumar por jugador y guardar desglose por subtorneo
      const tables = orderedStats.map((statId) => {
        const meta = getStatMeta(statId);
        const byPlayer = new Map();

        catRows.forEach((row) => {
          const sub = grp.subsById.get(row.subtournament_id);
          if (!sub) return;
          const subEnabled = getEnabledStatsFromConfig(sub.config);
          if (!subEnabled.includes(statId)) return;

          const pKey =
            row.participant_id || `manual:${row.player_name.trim().toLowerCase()}`;
          if (!byPlayer.has(pKey)) {
            const linked = row.participant_id
              ? participantMap.get(row.participant_id)
              : null;
            byPlayer.set(pKey, {
              playerKey: pKey,
              participantId: row.participant_id || null,
              participant: linked || null,
              playerName: linked?.name || row.player_name,
              total: 0,
              breakdown: [],
            });
          }

          const val = Number(row[meta.field] || 0);
          const rec = byPlayer.get(pKey);
          rec.total += val;

          const md = matchdayMap.get(sub.matchday_id);
          rec.breakdown.push({
            subId: sub.id,
            subName: sub.name,
            matchdayNumber: md?.matchday_number ?? 0,
            matchdayName: md?.name || 'Jornada',
            value: val,
          });
        });

        const rows = Array.from(byPlayer.values())
          .map((item) => ({
            ...item,
            breakdown: item.breakdown.sort(
              (a, b) => a.matchdayNumber - b.matchdayNumber
            ),
          }))
          .sort((a, b) => {
            if (b.total !== a.total) return b.total - a.total;
            return a.playerName.localeCompare(b.playerName, 'es');
          });

        return {
          statId,
          meta,
          rows,
        };
      });

      result.push({
        key: grp.key,
        name: grp.name,
        subCount: grp.subIds.size,
        tables,
      });
    });

    result.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return result;
  }, [subtournaments, subPlayerStats, participantMap, matchdayMap]);

  function buildWhatsAppText(catName, meta, rows) {
    const lines = [
      `${meta.emoji} *${tournament?.name || 'Torneo'}* — ${meta.tableTitle} (${catName})`,
      '',
    ];
    const top = rows.filter((r) => r.total > 0).slice(0, 15);
    if (top.length === 0) {
      lines.push('Todavía no hay registros cargados.');
    } else {
      top.forEach((r, idx) => {
        const medal =
          idx === 0 ? '🥇 ' : idx === 1 ? '🥈 ' : idx === 2 ? '🥉 ' : `${idx + 1}. `;
        lines.push(`${medal}*${r.playerName}* — *${r.total}* ${meta.shortLabel}`);
      });
    }
    return lines.join('\n');
  }

  if (categoryStatGroups.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center dark:border-white/10 dark:bg-white/[0.02]">
        <Award className="mx-auto mb-3 h-8 w-8 text-slate-400" />
        <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
          Sin estadísticas individuales activas
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          Activá el registro de Goles, Asistencias o Tarjetas al crear un subtorneo (o desde la pestaña interna del subtorneo) para ver acá las tablas acumuladas por categoría.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {categoryStatGroups.map((cat) => (
        <section key={cat.key} className="space-y-4">
          {/* Título de Categoría */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] classic:border-2 classic:border-[#1E4638] classic:bg-[#D9A441]/35 classic:text-[#1E4638]">
                <Tag className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-black tracking-tight text-slate-900 uppercase dark:text-white classic:text-[#1E4638]">
                  {cat.name}
                </h2>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Suma acumulada de {cat.subCount}{' '}
                  {cat.subCount === 1 ? 'subtorneo' : 'subtorneos'} · Tocá un jugador para ver el desglose
                </p>
              </div>
            </div>
          </div>

          {/* Una tabla grande por cada estadística activa en esta categoría */}
          <div className="space-y-5">
            {cat.tables.map(({ statId, meta, rows }) => (
              <div
                key={`${cat.key}-${statId}`}
                className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/85 px-4 py-3 dark:border-white/[0.08] dark:bg-[#0B0E14]/70 classic:border-b-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                  <div className="flex items-center gap-2">
                    <span className="text-lg leading-none">{meta.emoji}</span>
                    <h3 className="text-sm font-black tracking-tight text-slate-900 uppercase dark:text-white classic:text-[#1E4638]">
                      {meta.tableTitle} — {cat.name}
                    </h3>
                  </div>

                  {rows.length > 0 && (
                    <WhatsAppShareButton
                      compact
                      label="WhatsApp"
                      getText={() => buildWhatsAppText(cat.name, meta, rows)}
                    />
                  )}
                </div>

                {rows.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Todavía no hay registros de {meta.label.toLowerCase()} cargados en esta categoría.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-white/[0.06] classic:divide-[#1E4638]/15">
                    {rows.map((item, idx) => {
                      const rowExpandId = `${cat.key}|${statId}|${item.playerKey}`;
                      const isExpanded = expandedKey === rowExpandId;
                      const isMine =
                        Boolean(currentUserId) &&
                        item.participant?.user_id === currentUserId;

                      return (
                        <div key={rowExpandId}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedKey(isExpanded ? null : rowExpandId)
                            }
                            className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition ${
                              isMine
                                ? 'bg-emerald-50/60 dark:bg-[#CCFF00]/[0.07] classic:bg-[#EFE2CC]/75'
                                : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black tabular-nums ${
                                  idx === 0 && item.total > 0
                                    ? 'podium-gold text-amber-900 dark:text-amber-200'
                                    : idx === 1 && item.total > 0
                                    ? 'podium-silver text-slate-800 dark:text-slate-200'
                                    : idx === 2 && item.total > 0
                                    ? 'podium-bronze text-orange-900 dark:text-orange-200'
                                    : 'bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-slate-400'
                                }`}
                              >
                                {idx + 1}
                              </span>

                              <Avatar
                                name={item.playerName}
                                url={
                                  item.participant
                                    ? resolveParticipantAvatar(item.participant)
                                    : null
                                }
                                size="sm"
                                highlight={isMine}
                              />

                              <div className="min-w-0">
                                <p className="truncate text-sm font-extrabold text-slate-900 sm:text-base dark:text-white classic:text-[#1E4638]">
                                  {item.playerName}
                                </p>
                                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                  {item.breakdown.length}{' '}
                                  {item.breakdown.length === 1
                                    ? 'subtorneo'
                                    : 'subtorneos'}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
                              <span
                                className={`font-mono text-2xl font-black tabular-nums sm:text-3xl ${meta.accentText}`}
                              >
                                {item.total}
                              </span>
                              <ChevronDown
                                className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </div>
                          </button>

                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.18 }}
                                className="overflow-hidden border-t border-slate-100 bg-slate-50/75 dark:border-white/[0.06] dark:bg-[#0B0E14]/60 classic:border-[#1E4638]/15 classic:bg-[#EFE2CC]/50"
                              >
                                <div className="space-y-1.5 px-4 py-3 sm:px-6">
                                  <p className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Desglose por subtorneo
                                  </p>
                                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                    {item.breakdown.map((b) => (
                                      <div
                                        key={`${rowExpandId}-${b.subId}`}
                                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs dark:border-white/[0.08] dark:bg-[#141923] classic:border-[#1E4638]/25 classic:bg-[#FFFBF4]"
                                      >
                                        <div className="min-w-0">
                                          <p className="truncate font-bold text-slate-900 dark:text-white classic:text-[#1E4638]">
                                            {b.subName}
                                          </p>
                                          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                            {b.matchdayName}
                                          </p>
                                        </div>
                                        <span className="shrink-0 font-mono text-sm font-black text-emerald-700 tabular-nums dark:text-[#CCFF00] classic:text-[#D46F4D]">
                                          {meta.emoji} {b.value}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}