import React, { useState } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signInAnonymously
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { upsertUserProfile } from '../lib/db';
import { LogIn, UserPlus, ShieldAlert, Sparkles, User, Briefcase, Eye, EyeOff, Upload, Sun, Moon } from 'lucide-react';
import { CompanyLogo } from './CompanyLogo';
import { compressImage } from '../lib/image';

const AVATAR_PRESETS = [
  { id: 'av1', seed: 'Amanda', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Amanda' },
  { id: 'av2', seed: 'Bruno', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bruno' },
  { id: 'av3', seed: 'Clara', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Clara' },
  { id: 'av4', seed: 'Diego', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Diego' },
  { id: 'av5', seed: 'Eliana', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Eliana' },
  { id: 'av6', seed: 'Felipe', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felipe' },
];

interface LoginScreenProps {
  theme?: 'light' | 'dark';
  toggleTheme?: () => void;
}

export function LoginScreen({ theme, toggleTheme }: LoginScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('Designer de Interiores');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_PRESETS[0].url);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedDisplayName = displayName.trim().toLowerCase();

  const isAuthorizedForCEO = 
    (normalizedEmail === 'lukasmatozinhos@gmail.com' || normalizedEmail === 'lukasmatozinhos3@gmail.com') &&
    (normalizedDisplayName.includes('lucas') || normalizedDisplayName.includes('lukas')) &&
    normalizedDisplayName.includes('matozinhos');

  // Sync CEO role eligibility
  React.useEffect(() => {
    if (isSignUp) {
      if (isAuthorizedForCEO) {
        setRole('CEO');
      } else if (role === 'CEO') {
        setRole('Designer de Interiores');
      }
    }
  }, [isAuthorizedForCEO, isSignUp]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    // Check if logging in with Lucas's CEO credentials
    const isLucasCEO = (normalizedEmail === 'lukasmatozinhos@gmail.com' || normalizedEmail === 'lukasmatozinhos3@gmail.com') && 
                       (cleanPassword === 'Dante@040217.' || cleanPassword === 'Dante@040217');

    try {
      await signInWithEmailAndPassword(auth, normalizedEmail, cleanPassword);
    } catch (err: any) {
      console.error(err);
      
      // If Lucas is trying to log in but the account does not exist yet, we register it on-the-fly!
      if (isLucasCEO && (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password')) {
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, cleanPassword);
          const user = userCredential.user;

          // Upsert the special CEO profile in Firestore
          await upsertUserProfile({
            uid: user.uid,
            email: normalizedEmail,
            displayName: "Lucas Matozinhos Santos",
            photoURL: "https://api.dicebear.com/7.x/avataaars/svg?seed=Felipe", // Premium executive style avatar
            role: "CEO",
            createdAt: new Date().toISOString()
          });
          
          // It automatically signs in after creation
          setLoading(false);
          return;
        } catch (signUpErr: any) {
          console.error("Auto sign up for Lucas failed:", signUpErr);
          setError("Erro ao auto-registrar seu perfil de CEO: " + (signUpErr.message || "Tente cadastrar na aba 'Criar Conta'."));
          setLoading(false);
          return;
        }
      }

      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('E-mail ou senha incorretos. Tente novamente ou use o Login de Demonstração!');
      } else {
        setError(err.message || 'Erro ao realizar login.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    // Check if registering Lucas's CEO email
    const isLucasCEO = normalizedEmail === 'lukasmatozinhos@gmail.com' || normalizedEmail === 'lukasmatozinhos3@gmail.com';

    let finalDisplayName = displayName.trim();
    let finalRole = role;

    if (isLucasCEO) {
      finalDisplayName = "Lucas Matozinhos Santos";
      finalRole = "CEO";
    }

    if (!finalDisplayName && !isLucasCEO) {
      setError('Por favor, digite seu nome completo.');
      setLoading(false);
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, cleanPassword);
      const user = userCredential.user;

      // Upsert profile in Firestore
      await upsertUserProfile({
        uid: user.uid,
        email: user.email || normalizedEmail,
        displayName: finalDisplayName,
        photoURL: selectedAvatar,
        role: finalRole,
        createdAt: new Date().toISOString()
      });
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setError('Este e-mail já está em uso. Se for o seu, tente entrar diretamente na aba Entrar!');
      } else if (err.code === 'auth/weak-password') {
        setError('A senha deve conter pelo menos 6 caracteres.');
      } else {
        setError(err.message || 'Erro ao criar conta.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const demoEmail = "demo@planner.com";
      const demoPassword = "demo123password";
      
      try {
        await signInWithEmailAndPassword(auth, demoEmail, demoPassword);
      } catch (err) {
        try {
          const userCred = await createUserWithEmailAndPassword(auth, demoEmail, demoPassword);
          await upsertUserProfile({
            uid: userCred.user.uid,
            email: demoEmail,
            displayName: "Amanda Melo (Demo)",
            photoURL: "https://api.dicebear.com/7.x/avataaars/svg?seed=Amanda",
            role: "Coordenadora de Projetos",
            createdAt: new Date().toISOString()
          });
        } catch (createErr) {
          const anonCred = await signInAnonymously(auth);
          await upsertUserProfile({
            uid: anonCred.user.uid,
            email: "guest@planner.com",
            displayName: "Visitante Convidado",
            photoURL: "https://api.dicebear.com/7.x/avataaars/svg?seed=Guest",
            role: "Membro Convidado",
            createdAt: new Date().toISOString()
          });
        }
      }
    } catch (err: any) {
      console.error("Demo login fail:", err);
      setError("Erro ao iniciar sessão demo: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080d] flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Theme Toggler float */}
      {toggleTheme && (
        <button
          onClick={toggleTheme}
          type="button"
          className="absolute top-4 right-4 z-50 p-2.5 rounded-full bg-slate-900 border border-slate-800 text-amber-500 hover:text-amber-400 hover:bg-slate-800 transition-all cursor-pointer shadow-md"
          title={theme === 'light' ? 'Modo Escuro' : 'Modo Claro'}
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>
      )}

      {/* Dynamic Gold/Amber Background Accents */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-amber-950/10 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-amber-900/5 blur-[130px] pointer-events-none" />

      {/* Main card */}
      <div className="w-full max-w-md bg-[#0e1017] border border-slate-800/80 rounded-xl shadow-2xl p-6 sm:p-8 relative z-10 transition-all">
        
        {/* AM Logo & Subtitles */}
        <div className="flex flex-col items-center mb-6 text-center">
          <CompanyLogo size="md" className="mb-2" showText={true} />
          <h1 className="text-[11px] font-bold font-mono text-amber-500 uppercase tracking-[0.25em] mt-3">
            SISTEMA OPERACIONAL INTELIGENTE
          </h1>
          <p className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider mt-1.5 max-w-[320px]">
            Gestão Integrada de Projetos, Obras, Comercial e Financeiro
          </p>
        </div>

        {/* Tab selector */}
        <div className="flex bg-[#05060a] p-1 rounded-lg border border-slate-800/70 mb-5">
          <button
            onClick={() => { setIsSignUp(false); setError(null); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              !isSignUp ? 'bg-amber-500 text-[#07080d] shadow-md shadow-amber-500/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LogIn size={13} />
            Entrar
          </button>
          <button
            onClick={() => { setIsSignUp(true); setError(null); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              isSignUp ? 'bg-amber-500 text-[#07080d] shadow-md shadow-amber-500/10' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus size={13} />
            Criar Conta
          </button>
        </div>

        {/* Error Alert Box */}
        {error && (
          <div className="bg-rose-950/40 border border-rose-900/50 text-rose-300 text-xs rounded p-3 mb-5 flex items-start gap-2.5 animate-fadeIn">
            <ShieldAlert size={15} className="text-rose-400 shrink-0 mt-0.5" />
            <p className="leading-normal">{error}</p>
          </div>
        )}

        <form onSubmit={isSignUp ? handleSignUp : handleLogin} className="space-y-3.5">
          {isSignUp && (
            <>
              {/* Display Name Input */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                  Seu Nome Completo
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2 text-slate-500" size={14} />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex: Lucas Matozinhos"
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-800 rounded bg-[#05060a] text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all font-semibold"
                    required={isSignUp}
                  />
                </div>
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center justify-between">
                  <span>Sua Função / Cargo</span>
                  {isAuthorizedForCEO && (
                    <span className="text-[8px] text-amber-400 font-bold uppercase animate-pulse">Cargo Executivo Liberado</span>
                  )}
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-2 text-slate-500" size={14} />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-800 rounded bg-[#05060a] text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all font-semibold"
                  >
                    {isAuthorizedForCEO && (
                      <option value="CEO">CEO / Diretor Geral</option>
                    )}
                    <option value="Coordenador de Projetos">Coordenador de Projetos</option>
                    <option value="Coordenador de Marketing">Coordenador de Marketing</option>
                    <option value="Consultor de Marketing">Consultor de Marketing</option>
                    <option value="Arquiteto Líder">Arquiteto Líder</option>
                    <option value="Designer de Interiores">Designer de Interiores</option>
                    <option value="Engenheiro Civil">Engenheiro Civil</option>
                    <option value="Planejador Comercial">Planejador Comercial</option>
                    <option value="Membro do Time">Membro do Time</option>
                  </select>
                </div>
              </div>

              {/* Avatar Selection */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center justify-between">
                  <span>Escolha seu Avatar de Membro</span>
                  <span className="text-[8px] text-amber-500 font-mono font-bold uppercase">Ou envie foto abaixo</span>
                </label>
                <div className="grid grid-cols-6 gap-2 bg-[#05060a] p-1.5 border border-slate-800/80 rounded">
                  {AVATAR_PRESETS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setSelectedAvatar(av.url)}
                      className={`relative w-9 h-9 rounded-full overflow-hidden border-2 transition-all p-0.5 cursor-pointer ${
                        selectedAvatar === av.url ? 'border-amber-500 bg-amber-950/30 scale-105' : 'border-transparent hover:border-slate-700 hover:scale-102'
                      }`}
                      title={av.seed}
                    >
                      <img 
                        src={av.url} 
                        alt={av.seed} 
                        className="w-full h-full object-cover rounded-full" 
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  ))}

                  {/* Custom File Upload Option */}
                  <label className={`relative w-9 h-9 rounded-full overflow-hidden border-2 border-dashed transition-all p-0.5 flex flex-col items-center justify-center cursor-pointer bg-slate-950 hover:bg-slate-900 ${
                    !AVATAR_PRESETS.some(av => av.url === selectedAvatar) && selectedAvatar
                      ? 'border-amber-500 bg-amber-950/30 scale-105'
                      : 'border-slate-700 hover:border-amber-500'
                  }`} title="Enviar foto do seu dispositivo">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            const compressed = await compressImage(file);
                            setSelectedAvatar(compressed);
                          } catch (err) {
                            console.error("Erro ao processar imagem:", err);
                          }
                        }
                      }}
                    />
                    {!AVATAR_PRESETS.some(av => av.url === selectedAvatar) && selectedAvatar ? (
                      <img 
                        src={selectedAvatar} 
                        alt="Custom Upload" 
                        className="w-full h-full object-cover rounded-full" 
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <>
                        <Upload size={12} className="text-slate-400" />
                        <span className="text-[6px] text-slate-500 font-bold uppercase mt-0.5">Dispos.</span>
                      </>
                    )}
                  </label>
                </div>
              </div>
            </>
          )}

          {/* Email Input */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
              E-mail Comercial
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="exemplo@amprojetos.com.br"
              className="w-full px-3 py-1.5 text-xs border border-slate-800 rounded bg-[#05060a] text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all font-semibold"
              required
            />
          </div>

          {/* Password Input */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
              Senha
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="******"
                className="w-full pl-3 pr-9 py-1.5 text-xs border border-slate-800 rounded bg-[#05060a] text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all font-mono font-semibold"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2 text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-800/40 text-[#07080d] font-black text-[10px] rounded uppercase tracking-wider transition-all shadow-md shadow-amber-500/10 flex items-center justify-center gap-2 cursor-pointer mt-5"
          >
            {loading ? (
              <div className="w-3.5 h-3.5 border-2 border-[#07080d] border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                {isSignUp ? <UserPlus size={13} /> : <LogIn size={13} />}
                {isSignUp ? 'Finalizar Cadastro' : 'Acessar Sistema'}
              </>
            )}
          </button>
        </form>

        {/* Separator */}
        <div className="flex items-center my-4.5">
          <div className="flex-1 border-b border-slate-800/60"></div>
          <span className="px-3 text-[9px] font-bold uppercase text-slate-500 tracking-widest">OU</span>
          <div className="flex-1 border-b border-slate-800/60"></div>
        </div>

        {/* Demo login option */}
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="w-full py-1.5 bg-[#05060a] border border-slate-800/80 hover:bg-[#0c0d12] text-amber-500 hover:text-amber-400 font-bold text-[9px] rounded uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles size={12} className="text-amber-500" />
          Acesso Rápido de Teste (Amanda)
        </button>
      </div>

      <div className="mt-5 text-center z-10">
        <p className="text-[9px] font-mono text-slate-500">
          AM Projetos e Engenharia © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
