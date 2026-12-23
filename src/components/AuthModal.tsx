import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, LogOut, Mail, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../engine/types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { detectInAppBrowser } from '../lib/webview';

interface AuthModalProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
  onDemoSignIn: (email: string) => void;
  onSignOut: () => void;
}

export function AuthModal({ open, profile, onClose, onDemoSignIn, onSignOut }: AuthModalProps) {
  const [email, setEmail] = useState(profile.email ?? '');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const webViewInfo = detectInAppBrowser();

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Digite um e-mail válido.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setStep('otp');
      setMessage('Modo Demo: digite qualquer 6 dígitos (ex: 123456).');
      return;
    }
    setLoading(true);
    try {
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: cleaned,
        options: { shouldCreateUser: true },
      });
      if (otpErr) throw otpErr;
      setStep('otp');
      setMessage('Código de 6 dígitos enviado pro seu e-mail.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar código.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = otp.trim();
    if (code.length < 6) {
      setError('Informe o código de 6 dígitos.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      onDemoSignIn(email);
      setStep('email');
      setOtp('');
      onClose();
      return;
    }
    setLoading(true);
    try {
      const { error: verErr } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code,
        type: 'email',
      });
      if (verErr) throw verErr;
      setStep('email');
      setOtp('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código inválido.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    if (!isSupabaseConfigured || !supabase) {
      onDemoSignIn('demo@riftdiff.gg');
      onClose();
      return;
    }
    setLoading(true);
    try {
      const { error: gErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (gErr) throw gErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro no login Google.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/75"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="pointer-events-auto w-full max-w-sm bg-[#111318] border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] uppercase">
                    {profile.isLoggedIn ? 'Sua Conta' : 'Entrar'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {profile.isLoggedIn ? 'Pool e histórico ativos.' : 'Salve sua Pool e bônus VIP.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar modal de conta"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {profile.isLoggedIn ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#181B22] border border-[#10B981]/35 p-3 flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-[#10B981] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F8FAFC] truncate">
                        {profile.email}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Código Duo: <strong className="text-[#D4A94E]">{profile.referralCode}</strong>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      onClose();
                    }}
                    className="w-full py-2.5 rounded-lg bg-[#F43F5E]/15 border border-[#F43F5E]/40 text-[#FB7185] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#F43F5E]/25"
                  >
                    <LogOut className="w-4 h-4" />
                    Sair
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {webViewInfo.isWebView && (
                    <div className="rounded-lg bg-[#D4A94E]/15 border border-[#D4A94E]/40 p-2.5 text-[11px] text-[#E5C170] flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Navegador do <strong>{webViewInfo.appName}</strong>: login Google ocultado.
                        Use e-mail + código ou abra no Chrome/Safari.
                      </span>
                    </div>
                  )}

                  {step === 'email' ? (
                    <form onSubmit={handleSendOtp} className="space-y-2.5">
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-email"
                          name="email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="voce@email.com"
                          className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#181B22] border border-white/10 focus:border-[#D4A94E] focus:outline-none text-sm text-[#F8FAFC]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 rounded-lg bg-[#F8FAFC] text-[#08090C] font-bold text-sm hover:brightness-95 transition disabled:opacity-60"
                      >
                        {loading ? 'Enviando...' : 'Receber Código (OTP)'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-2.5">
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-otp"
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#181B22] border border-white/10 focus:border-[#D4A94E] focus:outline-none text-sm text-[#F8FAFC] font-mono tracking-[0.35em]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 rounded-lg bg-[#D4A94E] text-[#08090C] font-bold text-sm hover:brightness-110 transition disabled:opacity-60"
                      >
                        {loading ? 'Validando...' : 'Confirmar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep('email')}
                        className="w-full text-xs text-slate-400 hover:text-white"
                      >
                        Trocar e-mail
                      </button>
                    </form>
                  )}

                  {!webViewInfo.isWebView && step === 'email' && (
                    <>
                      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-500">
                        <div className="flex-1 h-px bg-white/[0.07]" />
                        <span>ou</span>
                        <div className="flex-1 h-px bg-white/[0.07]" />
                      </div>
                      <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={loading}
                        className="w-full py-2.5 rounded-lg bg-[#181B22] border border-white/10 hover:border-white/25 text-sm font-semibold text-[#F8FAFC]"
                      >
                        Continuar com Google
                      </button>
                    </>
                  )}

                  {message && <p className="text-xs text-[#34D399]">{message}</p>}
                  {error && <p className="text-xs text-[#FB7185]">{error}</p>}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
