import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppDispatch } from '../../../store/hooks';
import { useAuthState } from '../../Auth/hooks/useAuth';
import { notificationReceived, unreadSynced } from '../redux/notificationThunk';
import { openNotificationStream } from '../services/notificationStream';
import { notificationTarget } from '../utils/notificationTarget';
import { showDesktopAlert } from '../utils/desktopAlerts';

/**
 * Keeps the signed-in workspace subscribed to live notifications: the bell
 * count and list update immediately, a toast announces each new one, and an
 * opted-in desktop alert appears while the tab is in the background.
 */
export function useNotificationStream(): void {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, role } = useAuthState();
  const userId = user?.id ?? null;
  // Latest values without reopening the stream on every render.
  const roleRef = useRef(role);
  const navigateRef = useRef(navigate);
  useEffect(() => {
    roleRef.current = role;
    navigateRef.current = navigate;
  }, [role, navigate]);

  useEffect(() => {
    if (!userId) return undefined;
    return openNotificationStream({
      onReady: (unread) => dispatch(unreadSynced(unread)),
      onNotification: (notification) => {
        dispatch(notificationReceived(notification));
        const target = notificationTarget(notification, roleRef.current);
        const open = () => {
          if (target) navigateRef.current(target);
        };
        if (!showDesktopAlert(notification, open)) {
          toast(notification.title, { icon: '🔔', id: notification._id });
        }
      },
    });
  }, [dispatch, userId]);
}

export default useNotificationStream;
