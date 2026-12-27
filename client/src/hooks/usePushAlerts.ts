import { useCallback, useState } from 'react';
import { api } from '../lib/api';
import { apiUrl } from '../lib/env';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushAlerts(matchId: string, vapidPublicKey?: string) {
  const [enabled, setEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted',
  );
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const toggle = useCallback(async () => {
    setNote(null);
    if (typeof Notification === 'undefined') {
      setNote('Notifications are not supported in this browser.');
      return;
    }

    if (enabled) {
      setEnabled(false);
      setNote('Wicket alerts muted for this session.');
      return;
    }

    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setNote('Notification permission was denied.');
        return;
      }
      setEnabled(true);

      // Register Web Push subscription when PushManager is available
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        try {
          const key =
            vapidPublicKey ||
            (await fetch(apiUrl('/api/push/vapid-key'))
              .then((r) => r.json())
              .then((d: { publicKey?: string }) => d.publicKey || '')
              .catch(() => ''));
          if (key) {
            const reg = await navigator.serviceWorker.ready;
            const sub =
              (await reg.pushManager.getSubscription()) ??
              (await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
              }));
            await api.subscribePush(matchId, sub.toJSON());
            setNote('Wicket push alerts active!');
          } else {
            setNote('In-page wicket notifications enabled.');
          }
        } catch {
          setNote('In-page wicket notifications enabled.');
        }
      } else {
        setNote('In-page wicket notifications enabled.');
      }
    } finally {
      setBusy(false);
    }
  }, [enabled, matchId, vapidPublicKey]);

  const notifyWicket = useCallback(
    (title: string, body: string) => {
      if (!enabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
        return;
      }
      try {
        if (document.hidden) {
          new Notification(title, { body, icon: '/icon.svg', tag: 'krikbuzz-wicket' });
        }
      } catch {
        // ignore notification errors
      }
    },
    [enabled],
  );

  return { enabled, busy, note, toggle, notifyWicket };
}
