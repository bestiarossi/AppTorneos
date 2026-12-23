import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Crown,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  formatShortDate,
  getConfigSummaryItems,
  getFormatMeta,
  getRoleMeta,
} from '../utils/tournamentFormats';
import { getTournamentTheme } from '../utils/tournamentThemes';
import CreateTournamentModal from './CreateTournamentModal';
import { DashboardSkeleton } from './Skeletons';
import { useToast } from './ToastProvider';

export default function Dashboard({
  user,
  refreshTrigger = 0,
  onSelectTournament,
}) {
  const toast = useToast();
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const fetchTournaments = useCallback(async () => {
    setLoading(true);
    setFetchError('');

    try {
      const { data, error } = await supabase
        .from('tournament_members')
        .select(
          `
          id,
          role,
          created_at,
          tournament:tournaments (
            id,
            name,
            format,
            config,
            invite_code,
            created_by,
            created_at,
            tournament_participants (count)
          )
        `
        )
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      const validMemberships = (data || []).filter((item) => Boolean(item.tournament));
      setMemberships(validMemberships);
    } catch (err) {
      setFetchError(err?.message || 'No se pudieron cargar tus torneos.');
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    fetchTournaments();
  }, [fetchTournaments, refreshTrigger]);

  async function handleJoinByCode(e) {
    e.preventDefault();
    setJoinFeedback(null);

    const normalizedCode = inviteCode.trim().toUpperCase();
    if (!normalizedCode) {
      setJoinFeedback({
        type: 'error',
        message: 'Ingresa un código de invitación para unirte.',
      });
      return;
    }

    setJoining(true);

    try {
      const { data, error } = await supabase.rpc('join_tournament_by_code', {
        p_invite_code: normalizedCode,
      });

      if (error) {
        throw error;
      }

      setInviteCode('');
      await fetchTournaments();

      const msg = data?.already_member
        ? `Ya formabas parte de "${data?.name}".`
        : `¡Te uniste al torneo "${data?.name}"!`;

      toast.success(msg);
      setJoinFeedback({
        type: 'success',
        tournamentId: data?.tournament_id,
        message: msg,
      });
    } catch (err) {
      const errMsg =
        err?.message || 'No fue posible unirte con ese código de invitación.';
      toast.error(errMsg);
      setJoinFeedback({
        type: 'error',
        message: errMsg,
      });
    } finally {
      setJoining(false);
    }
  }

  async function handleTournamentCreated(newTournamentId) {
    setIsCreateModalOpen(false);
    await fetchTournaments();
    if (newTournamentId) {
      onSelectTournament(newTournamentId);
    }
  }

  function renderRoleIcon(role) {
    if (role === 'owner') return <Crown className="h-3 w-3" />;
    if (role === 'admin') return <ShieldCheck className="h-3 w-3" />;
    return <User className="h-3 w-3" />;
  }

  const count = memberships.length;
  const gridColsClass =
    count === 1
      ? 'grid-cols-1'
      : count === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <main className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-8">
      {/* Header atlético */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-0.5 text-[11px] font-bold tracking-wider text-emerald-600 uppercase dark:text-[#CCFF00] classic:text-[#C85A38]">
            Hub de Competencias
          </p>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase sm:text-3xl dark:text-white classic:text-[#132E25]">
            Mis Torneos
          </h1>
        </div>

        <motion.button
          whileTap={{ scale: 0.97 }}
          whileHover={{ scale: 1.02 }}
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-md shadow-emerald-600/20 transition hover:from-emerald-500 hover:to-teal-500 dark:bg-[#CCFF00] dark:bg-none dark:text-[#0B0E14] dark:shadow-[0_0_24px_-6px_rgba(204,255,0,0.45)] dark:hover:bg-[#d9ff33] classic:bg-[#C85A38] classic:bg-none classic:text-white classic:shadow-sm classic:hover:bg-[#b54e2e]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Crear Torneo</span>
        </motion.button>
      </div>

      {fetchError && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={fetchTournaments}
            className="min-h-[38px] rounded-xl bg-white px-3.5 py-1.5 text-xs font-extrabold tracking-wider text-rose-700 uppercase shadow-xs hover:bg-rose-100 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Lista full-width moderna de Torneos (sin tarjetas) */}
      {loading ? (
        <DashboardSkeleton />
      ) : memberships.length === 0 ? (
        <div className="border-y border-dashed border-slate-200 px-4 py-14 text-center dark:border-white/10 classic:border-[#184234]/20">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-[#CCFF00] classic:bg-[#F1EADF] classic:text-[#184234]">
            <Trophy className="h-7 w-7" />
          </div>
          <h3 className="text-base font-extrabold tracking-tight text-slate-900 uppercase dark:text-white classic:text-[#132E25]">
            Todavía no participas en ningún torneo
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400 classic:text-[#425E53]">
            Crea un nuevo torneo para invitar a tus amigos o ingresa abajo un código de
            invitación si ya armaron uno.
          </p>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold tracking-wider text-white uppercase shadow-sm transition hover:bg-emerald-700 dark:bg-[#CCFF00] dark:text-[#0B0E14] dark:hover:bg-[#d9ff33] classic:bg-[#C85A38] classic:text-white"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Crear mi primer torneo</span>
          </motion.button>
        </div>
      ) : (
        <div className="-mx-3 divide-y divide-slate-200/80 border-y border-slate-200/80 sm:mx-0 dark:divide-white/[0.07] dark:border-white/[0.08] classic:divide-[#184234]/12 classic:border-[#184234]/15">
          {memberships.map((membership, idx) => {
            const { tournament, role } = membership;
            const formatMeta = getFormatMeta(tournament.format);
            const roleMeta = getRoleMeta(role);
            const sportTheme = getTournamentTheme(tournament.config);
            const configItems = getConfigSummaryItems(
              tournament.format,
              tournament.config
            );
            const participantCount =
              tournament.tournament_participants?.[0]?.count ?? 0;
            const isLiveDraw = Boolean(tournament.config?.live_draw?.active);

            return (
              <motion.button
                key={tournament.id}
                type="button"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 360,
                  damping: 28,
                  delay: Math.min(idx * 0.045, 0.28),
                }}
                whileTap={{ scale: 0.992 }}
                onClick={() => onSelectTournament(tournament.id)}
                className="group relative flex w-full items-center justify-between gap-3 overflow-hidden bg-white/60 px-4 py-4 text-left transition-colors hover:bg-white sm:px-5 sm:py-5 dark:bg-white/[0.02] dark:hover:bg-white/[0.05] classic:bg-white/65 classic:hover:bg-white/95"
              >
                {/* Franja vertical temática a la izquierda */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-1 bg-gradient-to-b transition-all duration-200 group-hover:w-1.5 ${sportTheme.cardRibbon}`}
                />

                <div className="flex min-w-0 flex-1 items-center gap-3.5 pl-1 sm:gap-4">
                  {/* Emblema deportivo */}
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100/90 text-2xl transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 sm:h-14 sm:w-14 sm:text-3xl dark:bg-white/[0.06] classic:bg-[#F1EADF]">
                    {sportTheme.emoji}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${formatMeta.badgeClass}`}
                      >
                        {formatMeta.label}
                      </span>

                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${roleMeta.badgeClass}`}
                      >
                        {renderRoleIcon(role)}
                        <span>{roleMeta.label}</span>
                      </span>

                      {isLiveDraw && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-black tracking-wider text-rose-600 uppercase dark:bg-[#CCFF00]/20 dark:text-[#CCFF00]">
                          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-current" />
                          <span>En vivo</span>
                        </span>
                      )}
                    </div>

                    <h3 className="truncate text-lg font-black tracking-tight text-slate-900 uppercase transition-colors group-hover:text-emerald-700 sm:text-xl dark:text-white dark:group-hover:text-[#CCFF00] classic:text-[#132E25] classic:group-hover:text-[#C85A38]">
                      {tournament.name}
                    </h3>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400 classic:text-[#425E53]">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 classic:text-[#132E25]">
                        <Users className="h-3.5 w-3.5 text-slate-400 classic:text-[#C85A38]" />
                        {participantCount}{' '}
                        {participantCount === 1 ? 'jugador' : 'jugadores'}
                      </span>

                      {configItems.slice(0, 2).map((item, cIdx) => (
                        <span
                          key={cIdx}
                          className="hidden text-[11px] font-medium text-slate-500 sm:inline dark:text-slate-400"
                        >
                          · {item}
                        </span>
                      ))}

                      {tournament.created_at && (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 classic:text-[#5E796F]">
                          · {formatShortDate(tournament.created_at)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 text-emerald-600 dark:text-[#CCFF00] classic:text-[#C85A38]">
                  <span className="hidden text-xs font-extrabold tracking-wider uppercase sm:inline">
                    Entrar
                  </span>
                  <ChevronRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Sección plana de unión por código debajo de los torneos */}
      <section className="mt-8 border-t border-slate-200/80 pt-6 dark:border-white/[0.08] classic:border-[#184234]/15">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-[#CCFF00]/12 dark:text-[#CCFF00] classic:bg-[#C68B2C]/20 classic:text-[#7A4F0D]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase classic:text-[#425E53]">
                Acceso rápido
              </p>
              <h2 className="text-sm font-extrabold tracking-tight text-slate-900 uppercase dark:text-white classic:text-[#132E25]">
                Unirse con código de invitación
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 classic:text-[#425E53]">
                ¿Un amigo ya creó el torneo? Pídele el código o link e ingrésalo aquí.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleJoinByCode}
            className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto lg:min-w-[380px]"
          >
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => {
                setInviteCode(e.target.value.toUpperCase());
                if (joinFeedback) setJoinFeedback(null);
              }}
              placeholder="Ej: A7K9M2"
              maxLength={16}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-base font-bold tracking-widest text-slate-900 uppercase placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 placeholder:normal-case focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none sm:text-sm dark:border-white/[0.08] dark:bg-[#141923] dark:text-white dark:focus:border-[#CCFF00] dark:focus:ring-[#CCFF00]/20 classic:border-[#184234]/20 classic:bg-white classic:text-[#132E25] classic:focus:border-[#184234]"
            />
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={joining}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#2563EB] dark:hover:bg-blue-500 classic:bg-[#184234] classic:text-white classic:hover:bg-[#245342]"
            >
              {joining && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{joining ? 'Uniéndose...' : 'Unirse'}</span>
            </motion.button>
          </form>
        </div>

        {joinFeedback && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs font-semibold ${
              joinFeedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200 classic:border-2 classic:border-[#D46F4D] classic:bg-[#D46F4D]/15 classic:text-[#9E3F22]'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-[#CCFF00]/35 dark:bg-[#CCFF00]/10 dark:text-[#CCFF00] classic:border-2 classic:border-[#1E4638] classic:bg-[#1E4638]/10 classic:text-[#1E4638]'
            }`}
          >
            <div className="flex items-center gap-2">
              {joinFeedback.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{joinFeedback.message}</span>
            </div>

            {joinFeedback.tournamentId && (
              <button
                type="button"
                onClick={() => onSelectTournament(joinFeedback.tournamentId)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold tracking-wider text-white uppercase transition hover:bg-emerald-700 dark:bg-[#CCFF00] dark:text-[#0B0E14] dark:hover:bg-[#d9ff33] classic:bg-[#1E4638] classic:text-[#FBF5E8]"
              >
                <span>Abrir torneo</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </section>

      <CreateTournamentModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        userId={user.id}
        onCreated={handleTournamentCreated}
      />
    </main>
  );
}