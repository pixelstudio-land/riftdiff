import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Gift, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { BRAND } from '../config/brand';
import type { UserProfile } from '../engine/types';

interface ReferralModalProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
}

export function ReferralModal({ open, profile, onClose }: ReferralModalProps) {
  const [copied, setCopied] = useState(false);
  const referralUrl = `${window.location.origin}/?ref=${profile.referralCode}`;
  const whatsappText = `Bora subir no Wild Rift! Tô usando o ${BRAND.name} pra draft, build reativa e runas em 10s. Entra pelo meu link, faz login e roda 1 análise que nós dois ganhamos ${BRAND.referralBonusDays} dias VIP grátis: ${referralUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
                  <h2 className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] uppercase flex items-center gap-2">
                    <Gift className="w-5 h-5 text-[#10B981]" />
                    Chama o Duo
                  </h2>
                  <p className="text-xs text-slate-400">
                    +{BRAND.referralBonusDays} dias VIP ilimitados para os dois.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar modal Chama o Duo"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-xl bg-[#181B22] border border-white/[0.07] p-3 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Link único
                </div>
                <div className="text-xs font-mono text-[#34D399] break-all">{referralUrl}</div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="w-full py-2 rounded-lg bg-[#111318] border border-white/15 hover:border-white/30 text-xs font-semibold text-[#F8FAFC] flex items-center justify-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copiado!' : 'Copiar link'}
                </button>
              </div>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-lg bg-[#10B981] text-[#08090C] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar no WhatsApp
              </a>

              <div className="rounded-lg bg-[#181B22] border border-white/[0.06] p-2.5 flex items-start gap-2 text-[11px] text-slate-300">
                <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <p>
                  Anti-fraude: os {BRAND.referralBonusDays} dias caem só após seu Duo entrar pelo link,
                  fazer login e concluir 1 análise de draft.
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
