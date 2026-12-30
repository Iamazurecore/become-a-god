import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, requestPersistence } from '@/db/db';
import { AppShell } from '@/components/AppShell';
import { ToastProvider, useToast } from '@/components/Toast';
import { RankUpOverlay, RankHoldProvider } from '@/components/RankUpOverlay';
import { usePrefs, useProfile, useProgramme, useTemplates, useXp } from '@/hooks/useData';
import { ensurePrefs, runtimeFlags } from '@/services/appService';
import { applyMotionPref } from '@/lib/motion';
import { refreshMissions } from '@/rank/missionService';
import { evaluateReminders } from '@/rank/notificationService';
import { Dashboard } from '@/screens/Dashboard';
import { Intro } from '@/screens/Intro';
import { Onboarding } from '@/screens/Onboarding';
import { WorkoutsHome } from '@/screens/WorkoutsHome';
import { TemplateDetail } from '@/screens/TemplateDetail';
import { Library } from '@/screens/Library';
import { ExerciseDetail } from '@/screens/ExerciseDetail';
import { Player } from '@/screens/Player';
import { Completion } from '@/screens/Completion';
import { Profile, SettingsScreen } from '@/screens/Profile';
import { Splash } from '@/components/Splash';

const ProgrammeDetails = lazy(() => import('@/screens/ProgrammeDetails'));
const RoutineEditor = lazy(() => import('@/screens/RoutineEditor'));
const ProgressHome = lazy(() => import('@/screens/ProgressHome'));
const Totals = lazy(() => import('@/screens/Totals'));
const AllWorkouts = lazy(() => import('@/screens/AllWorkouts'));
const Measurements = lazy(() => import('@/screens/Measurements'));
const Photos = lazy(() => import('@/screens/Photos'));
const Records = lazy(() => import('@/screens/Records'));
const History = lazy(() => import('@/screens/History'));
const SessionDetail = lazy(() => import('@/screens/SessionDetail'));
const RankProfile = lazy(() => import('@/screens/RankProfile'));
const Missions = lazy(() => import('@/screens/Missions'));
const Coach = lazy(() => import('@/screens/Coach'));
const Install = lazy(() => import('@/screens/Install'));
const Backup = lazy(() => import('@/screens/Backup'));
const References = lazy(() => import('@/screens/References'));
const NotificationSettings = lazy(() => import('@/screens/NotificationSettings'));

function useServiceWorker() {
  const toast = useToast();
  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV || import.meta.env.VITE_PREVIEW) return;
    let cancelled = false;
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        if (cancelled) return;
        const update = registerSW({
          immediate: true,
          onNeedRefresh() {
            toast(
              <span className="flex items-center gap-3">
                Update available.
                <button className="font-semibold text-accent underline" onClick={() => update(true)}>
                  Reload
                </button>
              </span>,
              'default',
              true,
            );
          },
          onOfflineReady() {
            toast('Ready to work offline.', 'accent');
          },
        });
      })
      .catch(() => {
        /* SW unsupported in this context (e.g. sandboxed preview) */
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);
}

function Background() {
  const prefs = usePrefs();
  const profile = useProfile();
  const programme = useProgramme();
  const templates = useTemplates();
  const xp = useXp();
  const toast = useToast();
  const ran = useRef(false);

  useEffect(() => {
    applyMotionPref(prefs.reducedMotion);
  }, [prefs.reducedMotion]);

  // missions & reminders: on open and whenever the app returns to the foreground
  useEffect(() => {
    if (!profile || programme === undefined || !templates.length || !xp.loaded) return;
    const run = async () => {
      const { completed } = await refreshMissions({ profile, programme, templates, prefs });
      if (ran.current) completed.forEach((m) => toast(`Mission complete: ${m.title}, +${m.xp} XP`, 'accent'));
      ran.current = true;
      await evaluateReminders({ prefs, programme, templates, xpToNext: xp.next === null ? null : xp.toNext });
    };
    void run();
    const onVis = () => document.visibilityState === 'visible' && void run();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, programme, templates.length, xp.loaded, prefs.notifications.enabled]);
  return null;
}

function Gate() {
  const prefsRow = useLiveQuery(async () => (await db.prefs.get('prefs')) ?? null, []);
  const [booted, setBooted] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => {
    void ensurePrefs().then(() => setBooted(true));
    void requestPersistence();
  }, []);

  if (!booted || prefsRow === undefined) return <Splash />;
  const introSeen = !!prefsRow?.introSeen || runtimeFlags.introSeen;
  const onboarded = !!prefsRow?.onboarded || runtimeFlags.onboarded;
  if (!introSeen && loc.pathname !== '/intro') return <Navigate to="/intro" replace />;
  if (introSeen && !onboarded && !loc.pathname.startsWith('/onboarding') && loc.pathname !== '/intro') return <Navigate to="/onboarding" replace />;

  const shell = (el: React.ReactNode) => <AppShell>{el}</AppShell>;
  return (
    <>
      <Background />
      <Suspense fallback={<Splash />}>
        <Routes>
          <Route path="/intro" element={<Intro onDone={() => nav(onboarded ? '/' : '/onboarding', { replace: true })} />} />
          <Route path="/onboarding" element={<Onboarding mode="initial" />} />
          <Route path="/play/:id" element={<Player />} />
          <Route path="/complete/:id" element={<Completion />} />
          <Route path="/" element={shell(<Dashboard />)} />
          <Route path="/workouts" element={shell(<WorkoutsHome />)} />
          <Route path="/workouts/all" element={shell(<AllWorkouts />)} />
          <Route path="/workouts/programme" element={shell(<ProgrammeDetails />)} />
          <Route path="/workouts/t/:id" element={shell(<TemplateDetail />)} />
          <Route path="/workouts/edit/:id" element={shell(<RoutineEditor />)} />
          <Route path="/library" element={shell(<Library />)} />
          <Route path="/library/:id" element={shell(<ExerciseDetail />)} />
          <Route path="/progress" element={shell(<ProgressHome />)} />
          <Route path="/progress/totals" element={shell(<Totals />)} />
          <Route path="/progress/measurements" element={shell(<Measurements />)} />
          <Route path="/progress/photos" element={shell(<Photos />)} />
          <Route path="/progress/records" element={shell(<Records />)} />
          <Route path="/progress/history" element={shell(<History />)} />
          <Route path="/progress/history/:id" element={shell(<SessionDetail />)} />
          <Route path="/rank" element={shell(<RankProfile />)} />
          <Route path="/rank/:section" element={shell(<RankProfile />)} />
          <Route path="/missions" element={shell(<Missions />)} />
          <Route path="/coach" element={shell(<Coach />)} />
          <Route path="/profile" element={shell(<Profile />)} />
          <Route path="/profile/settings" element={shell(<SettingsScreen />)} />
          <Route path="/profile/assessment" element={<Onboarding mode="reassess" />} />
          <Route path="/profile/install" element={shell(<Install />)} />
          <Route path="/profile/backup" element={shell(<Backup />)} />
          <Route path="/profile/references" element={shell(<References />)} />
          <Route path="/profile/notifications" element={shell(<NotificationSettings />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <RankUpOverlay />
    </>
  );
}

function SWBridge() {
  useServiceWorker();
  return null;
}

export function App() {
  return (
    <ToastProvider>
      <RankHoldProvider>
        <SWBridge />
        <Gate />
      </RankHoldProvider>
    </ToastProvider>
  );
}
