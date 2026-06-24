import { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './lib/firebase';
import { 
  seedDefaultDataIfEmpty, 
  subscribeBuckets, 
  subscribeTasks, 
  subscribeUsers,
  subscribeChatMessages
} from './lib/db';
import { PlannerBucket, PlannerTask, UserProfile, ChatMessage } from './types';
import { LoginScreen } from './components/LoginScreen';
import { PlannerBoard } from './components/PlannerBoard';
import { Sparkles, Database, AlertTriangle, RefreshCw, LogOut } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [loadingData, setLoadingData] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [retryTrigger, setRetryTrigger] = useState(0);

  // Theme State
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('app-theme') as 'light' | 'dark') || 'dark';
  });

  // Apply theme class to document element
  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }
    localStorage.setItem('app-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  // Firestore real-time data states
  const [buckets, setBuckets] = useState<PlannerBucket[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // 1. Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoadingAuth(false);
      if (!firebaseUser) {
        // If logged out, reset data loading
        setLoadingData(true);
        setDbError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // 1.5. Ensure User Profile exists in Firestore and has correct role
  useEffect(() => {
    if (!user || users.length === 0) return;

    const currentProfile = users.find(u => u.uid === user.uid);
    const isLucas = user.email?.toLowerCase() === 'lukasmatozinhos3@gmail.com' || user.email?.toLowerCase() === 'lukasmatozinhos@gmail.com';

    if (!currentProfile) {
      const finalDisplayName = isLucas ? "Lucas Matozinhos Santos" : (user.displayName || user.email?.split('@')[0] || "Membro");
      const finalRole = isLucas ? "CEO" : "Designer de Interiores";
      
      const newProfile: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        displayName: finalDisplayName,
        photoURL: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${finalDisplayName}`,
        role: finalRole,
        createdAt: new Date().toISOString()
      };

      import('./lib/db').then(({ upsertUserProfile }) => {
        upsertUserProfile(newProfile).catch(err => {
          console.error("Auto upsert user profile failed:", err);
        });
      });
    } else if (isLucas && currentProfile.role !== 'CEO') {
      const updatedProfile = {
        ...currentProfile,
        displayName: "Lucas Matozinhos Santos",
        role: "CEO"
      };
      import('./lib/db').then(({ upsertUserProfile }) => {
        upsertUserProfile(updatedProfile).catch(err => {
          console.error("Auto update Lucas role to CEO failed:", err);
        });
      });
    }
  }, [user, users]);

  // 2. Real-time Database Listener & Seeder
  useEffect(() => {
    if (!user) return;

    let unsubBuckets: (() => void) | null = null;
    let unsubTasks: (() => void) | null = null;
    let unsubUsers: (() => void) | null = null;
    let unsubChat: (() => void) | null = null;

    async function initializeDatabaseAndListeners() {
      try {
        setLoadingData(true);
        setDbError(null);
        
        // Seed default buckets/tasks/profiles if database is empty
        await seedDefaultDataIfEmpty();

        const handleSubscriptionError = (err: any) => {
          console.error("Subscription error caught:", err);
          let userMessage = "Ocorreu um erro ao sincronizar com o banco de dados do Firestore.";
          if (err && err.message) {
            if (err.message.includes("quota") || err.message.includes("exceed")) {
              userMessage = "Cota de uso do banco de dados excedida temporariamente.";
            } else if (err.message.includes("permission") || err.message.includes("insufficient")) {
              userMessage = "Permissão insuficiente para ler os dados do banco. Se você acabou de se cadastrar ou de alterar seu cargo, verifique sua conexão ou tente re-entrar na conta.";
            } else if (err.message.includes("size") || err.message.includes("exceeds the maximum allowed size")) {
              userMessage = "Limite de tamanho de documento do Firestore excedido (máximo de 1MB por usuário). Algum usuário tentou enviar uma foto de alta resolução sem compressão.";
            } else {
              userMessage = `Erro do Firestore: ${err.message}`;
            }
          }
          setDbError(userMessage);
          setLoadingData(false);
        };

        // Start listening to users
        unsubUsers = subscribeUsers((loadedUsers) => {
          setUsers(loadedUsers);
        }, handleSubscriptionError);

        // Start listening to columns (buckets)
        unsubBuckets = subscribeBuckets((loadedBuckets) => {
          setBuckets(loadedBuckets);
        }, handleSubscriptionError);

        // Start listening to planner tasks
        unsubTasks = subscribeTasks((loadedTasks) => {
          setTasks(loadedTasks);
          setLoadingData(false); // Done initializing
        }, handleSubscriptionError);

        // Start listening to chat messages
        unsubChat = subscribeChatMessages((loadedMessages) => {
          setChatMessages(loadedMessages);
        }, handleSubscriptionError);

      } catch (err: any) {
        console.error("Error setting up database subscriptions:", err);
        setDbError(err?.message || "Erro de inicialização do banco.");
        setLoadingData(false);
      }
    }

    initializeDatabaseAndListeners();

    // Cleanup listeners on unmount or logout
    return () => {
      if (unsubBuckets) unsubBuckets();
      if (unsubTasks) unsubTasks();
      if (unsubUsers) unsubUsers();
      if (unsubChat) unsubChat();
    };
  }, [user, retryTrigger]);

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
    return <LoginScreen theme={theme} toggleTheme={toggleTheme} />;
  }

  // Database Connection Error view
  if (dbError) {
    return (
      <div className="min-h-screen bg-[#07080d] flex flex-col justify-center items-center p-4 font-sans text-slate-200">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800/80 rounded-xl p-6 shadow-2xl text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 mx-auto">
            <AlertTriangle size={24} />
          </div>
          
          <div className="space-y-1.5">
            <h2 className="text-sm font-black text-slate-100 uppercase tracking-widest">
              Erro de Sincronização
            </h2>
            <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
              Não foi possível estabelecer uma conexão em tempo real com o Firestore.
            </p>
          </div>

          <div className="bg-[#05060a] border border-slate-800/60 rounded p-3 text-left">
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">
              Detalhes do Erro:
            </p>
            <p className="text-[11px] text-rose-400 font-mono break-words leading-relaxed">
              {dbError}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => {
                setDbError(null);
                setLoadingData(true);
                setRetryTrigger(prev => prev + 1);
              }}
              className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-[10px] uppercase tracking-wider rounded transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/10"
            >
              <RefreshCw size={11} className="animate-spin" style={{ animationDuration: '3s' }} />
              Tentar Novamente
            </button>
            
            <button
              onClick={() => auth.signOut()}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-[10px] uppercase tracking-wider rounded transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-slate-700"
            >
              <LogOut size={11} />
              Desconectar
            </button>
          </div>
        </div>
      </div>
    );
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
  return <PlannerBoard buckets={buckets} tasks={tasks} users={users} chatMessages={chatMessages} theme={theme} toggleTheme={toggleTheme} />;
}
