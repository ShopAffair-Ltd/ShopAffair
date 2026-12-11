import React, { useEffect, useState } from 'react';
import { Download, Bell, X, Share } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'shopaffair_install_prompt_dismissed_at';
const DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

export default function InstallAppPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied'
  );

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIosSafari(ios);

    const lastDismissed = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (!lastDismissed || Date.now() - lastDismissed > DISMISS_COOLDOWN_MS) {
      setDismissed(false);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setDismissed(true);
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } catch {}
  };

  const showInstallSection = !isStandalone && (Boolean(deferredPrompt) || isIosSafari);
  const showNotifSection = typeof window !== 'undefined' && 'Notification' in window && notifPermission === 'default';

  if (dismissed || (!showInstallSection && !showNotifSection)) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-sm z-40 bg-white border border-purple-200 rounded-2xl shadow-xl p-3 flex items-start gap-2.5">
      <img src="/Image/logo.png" alt="ShopAffair" className="w-9 h-9 rounded-xl object-contain shrink-0 bg-purple-50 p-1" />
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-slate-900">
              {showInstallSection ? 'Add ShopAffair to Home Screen' : 'Enable Phone Alerts'}
            </p>
            <p className="text-[10px] text-slate-500 leading-snug">
              {showInstallSection
                ? isIosSafari && !deferredPrompt
                  ? 'Tap Share below, then select "Add to Home Screen" for quick app access.'
                  : 'Install ShopAffair on your phone for faster access and instant alerts.'
                : 'Get real-time escrow, trade, and chat notifications on your phone.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer shrink-0"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {showInstallSection && deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              Add to Home Screen
            </button>
          )}
          {showInstallSection && isIosSafari && !deferredPrompt && (
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-50 text-purple-700 text-[10px] font-bold rounded-lg">
              <Share className="w-3 h-3" /> Share → Add to Home Screen
            </span>
          )}
          {showNotifSection && (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <Bell className="w-3 h-3 text-purple-600" />
              Enable Alerts
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
