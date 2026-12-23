import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCircle2, Copy, Crown, Loader2, QrCode, ShieldCheck, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { BRAND, type PlanId } from '../config/brand';
import type { UserProfile } from '../engine/types';
import { checkPixStatus, createPixOrder, type PixCreateResponse } from '../lib/apiClient';

interface PaywallModalProps {
  open: boolean;
  profile: UserProfile;
  isVip: boolean;
  onClose: () => void;
  onPaymentApproved: (plan: PlanId, serverVipUntil?: string | null) => void;
}

export function PaywallModal({
  open,
  profile,
  isVip,
  onClose,
  onPaymentApproved,
}: PaywallModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('season');
  const [showExtendCheckout, setShowExtendCheckout] = useState(false);
  const [pixOrder, setPixOrder] = useState<PixCreateResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusLabel, setStatusLabel] = useState<'idle' | 'waiting' | 'approved'>('idle');

  useEffect(() => {
    if (!open) {
      setShowExtendCheckout(false);
      setPixOrder(null);
      setQrDataUrl(null);
      setStatusLabel('idle');
      setCopied(false);
    }
  }, [open]);

  useEffect(() => {
    if (!pixOrder) return;
    if (pixOrder.qrCodeBase64) {
      setQrDataUrl(`data:image/png;base64,${pixOrder.qrCodeBase64}`);
      return;
    }
    QRCode.toDataURL(pixOrder.qrCode, {
      width: 200,
      margin: 1,
      color: { dark: '#08090C', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [pixOrder]);

  // Automatic status polling every 3s (aligned with Wrapped checkout)
  useEffect(() => {
    if (!pixOrder || pixOrder.demo || statusLabel !== 'waiting') return;
    const interval = setInterval(async () => {
      const st = await checkPixStatus(pixOrder.orderId, pixOrder.demo);
      if (st.status === 'approved') {
        setStatusLabel('approved');
        onPaymentApproved(pixOrder.plan, st.vipUntil);
        setTimeout(onClose, 900);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [pixOrder, statusLabel, onPaymentApproved, onClose]);

  const handleGeneratePix = async () => {
    setLoading(true);
    try {
      const order = await createPixOrder(selectedPlan, profile.id, profile.email);
      setPixOrder(order);
      setStatusLabel('waiting');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!pixOrder) return;
    await navigator.clipboard.writeText(pixOrder.qrCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const vipDate = profile.vipUntil
    ? new Date(profile.vipUntil).toLocaleDateString('pt-BR')
    : null;

  // When VIP is already active, NEVER auto-generate checkout — show clean status card first!
  const showingVipActiveView = isVip && !showExtendCheckout && !pixOrder;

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
            <div className="pointer-events-auto w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#111318] border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] uppercase flex items-center gap-2">
                    <Crown className="w-5 h-5 text-[#D4A94E]" />
                    Passe VIP {BRAND.name}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {showingVipActiveView
                      ? 'Todos os recursos liberados.'
                      : 'Build reativa, runas e plano ilimitados.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar modal de planos"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {showingVipActiveView ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#D4A94E]/10 border border-[#D4A94E]/45 p-4 text-center space-y-2">
                    <div className="w-10 h-10 rounded-full bg-[#D4A94E]/20 border border-[#D4A94E]/50 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-5 h-5 text-[#E5C170]" />
                    </div>
                    <div className="font-telemetry font-extrabold text-2xl text-[#F8FAFC] uppercase">
                      Passe VIP Ativo{vipDate ? ` até ${vipDate}` : ''}
                    </div>
                    <p className="text-xs text-slate-300">
                      Builds reativas, ramos alternativos, 7º slot e runas ilimitados em todo draft.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowExtendCheckout(true)}
                      className="flex-1 py-2.5 rounded-lg bg-[#181B22] border border-white/15 hover:border-[#D4A94E]/50 text-xs font-bold text-[#F8FAFC] transition"
                    >
                      Estender Passe
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 py-2.5 rounded-lg bg-[#D4A94E] text-[#08090C] text-xs font-bold hover:brightness-110 transition"
                    >
                      Voltar pro Draft
                    </button>
                  </div>
                </div>
              ) : !pixOrder ? (
                <>
                  <div className="space-y-2">
                    {(['season', 'monthly'] as PlanId[]).map((planId) => {
                      const plan = BRAND.plans[planId];
                      const active = selectedPlan === planId;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlan(plan.id)}
                          className={`w-full text-left rounded-xl p-3.5 border transition ${
                            active
                              ? planId === 'season'
                                ? 'bg-[#D4A94E]/10 border-[#D4A94E]'
                                : 'bg-[#181B22] border-white/30'
                              : 'bg-[#181B22] border-white/[0.07] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-telemetry font-bold text-xl text-[#F8FAFC] uppercase">
                                {plan.name}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                  planId === 'season'
                                    ? 'bg-[#D4A94E] text-[#08090C]'
                                    : 'bg-white/10 text-slate-200'
                                }`}
                              >
                                {plan.badge}
                              </span>
                            </div>
                            <span className="font-telemetry font-extrabold text-2xl text-[#F8FAFC]">
                              {plan.priceLabel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">{plan.subtitle}</p>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGeneratePix}
                    className="w-full py-3 rounded-lg bg-[#D4A94E] text-[#08090C] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <QrCode className="w-4 h-4" />
                    )}
                    Gerar Pix — {BRAND.plans[selectedPlan].priceLabel}
                  </button>

                  {isVip && (
                    <button
                      type="button"
                      onClick={() => setShowExtendCheckout(false)}
                      className="w-full text-xs text-slate-400 hover:text-white"
                    >
                      Voltar ao status VIP
                    </button>
                  )}
                </>
              ) : (
                <div className="space-y-3 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/40 text-[11px] font-semibold text-[#34D399]">
                      {statusLabel === 'approved' ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Confirmado!
                        </>
                      ) : (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Aguardando pagamento Pix...
                        </>
                      )}
                    </div>

                    {qrDataUrl && (
                      <div className="bg-white p-3 rounded-xl shadow-lg">
                        <img src={qrDataUrl} alt="QR Code Pix" className="w-44 h-44 block" />
                      </div>
                    )}
                  </div>

                  <div className="text-left space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Pix Copia e Cola
                    </div>
                    <div className="rounded-lg bg-[#181B22] border border-white/10 p-2 text-[11px] font-mono text-slate-300 break-all max-h-16 overflow-y-auto">
                      {pixOrder.qrCode}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="w-full py-2.5 rounded-lg bg-[#10B981] text-[#08090C] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? 'Copiado!' : 'Copiar Pix Copia e Cola'}
                    </button>
                  </div>

                  {pixOrder.demo && (
                    <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                      <p className="text-[10px] text-[#E5C170]">
                        Modo Demo (sem MERCADOPAGO_ACCESS_TOKEN).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setStatusLabel('approved');
                          onPaymentApproved(pixOrder.plan, null);
                          setTimeout(onClose, 650);
                        }}
                        className="w-full py-2 rounded-lg bg-[#D4A94E]/15 border border-[#D4A94E]/50 text-[#E5C170] text-xs font-bold hover:bg-[#D4A94E]/25"
                      >
                        Simular aprovação Pix (Demo)
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setPixOrder(null);
                      setStatusLabel('idle');
                    }}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Voltar
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
