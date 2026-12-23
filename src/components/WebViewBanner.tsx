import { Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { detectInAppBrowser } from '../lib/webview';

export function WebViewBanner() {
  const [dismissed, setDismissed] = useState(false);
  const info = detectInAppBrowser();
  if (!info.isWebView || dismissed) return null;

  return (
    <div className="bg-[#D4A94E]/15 border-b border-[#D4A94E]/40 px-3 py-1.5 text-xs text-[#E5C170]">
      <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <p className="truncate">
            Aberto no <strong>{info.appName}</strong> — toque em <strong>⋯ → Chrome/Safari</strong> para instalar e usar login Google.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Fechar aviso"
          className="p-1 rounded hover:bg-white/10"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
