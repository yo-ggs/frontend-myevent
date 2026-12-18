import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { ApiError } from './api';
import { request } from './notifications';
import type { Notification } from './notifications';

const NOTIFICATIONS_REFRESH_INTERVAL_MS = 5_000;

type UpdateItems = (items: Notification[]) => Notification[];
type NotificationsState = {
  token: string | null;
  items: Notification[];
  loading: boolean;
  error: string;
};

const NotificationsContext = createContext<{
  items: Notification[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  updateItems: (update: UpdateItems) => void;
  // Dernière notif arrivée pendant que l'app est ouverte (bandeau en haut de l'écran)
  fresh: Notification | null;
  dismissFresh: () => void;
} | null>(null);

// onSessionExpired : appelé quand le back refuse le token (401), par exemple expiré au bout de 30 jours
export function NotificationsProvider({
  token,
  onSessionExpired,
  children,
}: PropsWithChildren<{ token: string | null; onSessionExpired?: () => void }>) {
  const [state, setState] = useState<NotificationsState>({
    token,
    items: [],
    loading: !!token,
    error: '',
  });
  const pending = useRef<{ token: string; controller: AbortController } | null>(null);
  // Notifs déjà connues : au premier chargement on les retient toutes sans bandeau,
  // ensuite une notif non lue qu'on ne connaissait pas encore devient « fresh »
  const known = useRef<{ token: string; ids: Set<string> } | null>(null);
  const [fresh, setFresh] = useState<Notification | null>(null);

  const refresh = useCallback(async () => {
    if (!token || pending.current?.token === token) return;
    pending.current?.controller.abort();
    const controller = new AbortController();
    pending.current = { token, controller };
    try {
      const data = await request<{ notifications: Notification[] }>(token, '/notifications', {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setState({ token, items: data.notifications, loading: false, error: '' });
        if (known.current?.token === token) {
          const seen = known.current.ids;
          // La liste arrive de la plus récente à la plus ancienne : la première nouvelle est la dernière arrivée
          const newest = data.notifications.find((item) => !item.isRead && !seen.has(item._id));
          if (newest) setFresh(newest);
        }
        known.current = { token, ids: new Set(data.notifications.map((item) => item._id)) };
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error instanceof ApiError && error.status === 401) onSessionExpired?.();
        setState((current) => ({
          token,
          items: current.token === token ? current.items : [],
          loading: false,
          error:
            error instanceof Error ? error.message : 'Impossible de charger les notifications.',
        }));
      }
    } finally {
      if (pending.current?.controller === controller) pending.current = null;
    }
  }, [token, onSessionExpired]);

  useEffect(() => {
    setFresh(null);
    setState((current) =>
      current.token === token ? current : { token, items: [], loading: !!token, error: '' },
    );
    if (!token) return;
    void refresh();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, NOTIFICATIONS_REFRESH_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') void refresh();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
      if (pending.current?.token === token) {
        pending.current.controller.abort();
        pending.current = null;
      }
    };
  }, [refresh, token]);

  const updateItems = useCallback(
    (update: UpdateItems) => {
      // Une réponse GET lancée avant la modification pourrait contenir l'ancien état.
      if (pending.current?.token === token) {
        pending.current.controller.abort();
        pending.current = null;
      }
      setState((current) =>
        current.token === token ? { ...current, items: update(current.items) } : current,
      );
    },
    [token],
  );

  const current = state.token === token ? state : { items: [], loading: !!token, error: '' };
  return (
    <NotificationsContext.Provider
      value={{ ...current, refresh, updateItems, fresh, dismissFresh: () => setFresh(null) }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) throw new Error('NotificationsProvider manquant.');
  return context;
}

export function useUnreadNotificationCount() {
  const context = useContext(NotificationsContext);
  return context?.items.filter((notification) => !notification.isRead).length ?? 0;
}
