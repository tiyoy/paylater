'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const STANDALONE_QUERY = '(display-mode: standalone)';

function subscribeToInstallState(onStoreChange: () => void) {
  const mql = window.matchMedia(STANDALONE_QUERY);
  mql.addEventListener('change', onStoreChange);
  window.addEventListener('appinstalled', onStoreChange);
  return () => {
    mql.removeEventListener('change', onStoreChange);
    window.removeEventListener('appinstalled', onStoreChange);
  };
}

function getInstallStateSnapshot() {
  return (
    window.matchMedia(STANDALONE_QUERY).matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function getInstallStateServerSnapshot() {
  return false;
}

function subscribeToNothing() {
  return () => {};
}

function getIOSSnapshot() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function getIOSServerSnapshot() {
  return false;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedByPrompt, setInstalledByPrompt] = useState(false);

  const isStandalone = useSyncExternalStore(
    subscribeToInstallState,
    getInstallStateSnapshot,
    getInstallStateServerSnapshot
  );
  const isIOS = useSyncExternalStore(subscribeToNothing, getIOSSnapshot, getIOSServerSnapshot);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledByPrompt(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Register service worker if supported
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('SW registration info:', err);
      });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstalledByPrompt(true);
      setDeferredPrompt(null);
    }
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled: isStandalone || installedByPrompt,
    isIOS,
    install,
  };
}