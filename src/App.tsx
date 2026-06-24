import { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './lib/firebase';
import { 
  seedDefaultDataIfEmpty, 
  subscribeBuckets, 
  subscribeTasks, 
  subscribeUsers 
} from './lib/db';
import { PlannerBucket, PlannerTask, UserProfile } from './types';
import { LoginScreen } from './components/LoginScreen';
import { PlannerBoard } from './components/PlannerBoard';
import { Sparkles, Database } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [loadingData, setLoadingData] = useState(true);

  // Firestore real-time data states
  const [buckets, setBuckets] = useState<PlannerBucket[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  // 1. Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoadingAuth(false);
      if (!firebaseUser) {
        // If logged out, reset data loading
        setLoadingData(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Real-time Database Listener & Seeder
  useEffect(() => {
    if (!user) return;

    let unsubBuckets: (() => void) | null = null;
    let unsubTasks: (() => void) | null = null;
    let unsubUsers: (() => void) | null = null;

    async function initializeDatabaseAndListeners() {
      try {
        setLoadingData(true);
        // Seed default buckets/tasks/profiles if database is empty
        await seedDefaultDataIfEmpty();

        // Start listening to users
        unsubUsers = subscribeUsers((loadedUsers) => {
          setUsers(loadedUsers);
        });

        // Start listening to columns (buckets)
        unsubBuckets = subscribeBuckets((loadedBuckets) => {
          setBuckets(loadedBuckets);
        });

        // Start listening to planner tasks
        unsubTasks = subscribeTasks((loadedTasks) => {
          setTasks(loadedTasks);
          setLoadingData(false); // Done initializing
        });

      } catch (err) {
        console.error("Error setting up database subscriptions:", err);
        setLoadingData(false);
      }
    }

    initializeDatabaseAndListeners();

    // Cleanup listeners on unmount or logout
    return () => {
      if (unsubBuckets) unsubBuckets();
      if (unsubTasks) unsubTasks();
      if (unsubUsers) unsubUsers();
    };
  }, [user]);

  // Loading indicator for Firebase Auth
  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center font-sans">
        <div className="w-12 h-12 rounded bg-indigo-600 flex items-center justify-center text-white font-black text-xl mb-4 animate-bounce">
          P
        </div>
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest animate-pulse">
          Iniciando Autenticação...
        </p>
      </div>
    );
  }

  // Not Logged In screen
  if (!user) {
    return <LoginScreen />;
  }

  // Loading indicator for Firestore syncing
  if (loadingData) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center font-sans">
        <Database size={32} className="text-indigo-400 animate-pulse mb-3" />
        <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-xs text-slate-300 font-bold uppercase tracking-widest">
          Sincronizando com Firestore
        </p>
        <p className="text-[10px] text-slate-500 font-mono mt-1">
          Carregando dados em tempo real...
        </p>
      </div>
    );
  }

  // Active Planner board dashboard
  return <PlannerBoard buckets={buckets} tasks={tasks} users={users} />;
}
