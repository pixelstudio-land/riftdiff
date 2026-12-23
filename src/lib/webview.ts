export interface InAppBrowserInfo {
  isWebView: boolean;
  appName: string | null;
}

const WEBVIEW_PATTERNS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /BytedanceWebview|TikTok|musical_ly|trill/i, name: 'TikTok' },
  { pattern: /Instagram/i, name: 'Instagram' },
  { pattern: /FBAN|FBAV|FB_IAB|FBIOS/i, name: 'Facebook' },
  { pattern: /Kwai|Kuaishou/i, name: 'Kwai' },
  { pattern: /Snapchat/i, name: 'Snapchat' },
  { pattern: /Line\//i, name: 'LINE' },
  { pattern: /; wv\)/i, name: 'Android WebView' },
];

export function detectInAppBrowser(userAgent?: string): InAppBrowserInfo {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  for (const { pattern, name } of WEBVIEW_PATTERNS) {
    if (pattern.test(ua)) {
      return { isWebView: true, appName: name };
    }
  }
  return { isWebView: false, appName: null };
}

export function isInAppBrowser(userAgent?: string): boolean {
  return detectInAppBrowser(userAgent).isWebView;
}
