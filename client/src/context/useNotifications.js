import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from './AuthContext';

const POLL_INTERVAL = 30000; // 30 seconds

export function useNotifications() {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState([]);
    const prevCountRef = useRef(0);
    const audioRef = useRef(null);

    // Lazy-init audio
    const playSound = useCallback(() => {
        try {
            if (!audioRef.current) {
                // Short soft bell sound as base64 WAV
                audioRef.current = new Audio(
                    'data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAA' +
                    'EAAQAQBAAABAAACABIAAAB3YXZlZm10IBAAAAABAAEAQB' +
                    'AAABAAACABIAAAB' +
                    'ZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EzMF+l4N6x' +
                    'aDMpVpfQ4reAajoeToeuyKCJej4ZQHK44LiVhXkwDylrnta7' +
                    'nIR+NxApcqvi0LaYiXs2Cixt0/i+rpSJeC8GJ2es6eW4oIl7' +
                    'NQQja7Ho3rOeinkzAyBxu+7buaKMejABHHS56OC0oox6LgAY' +
                    'drjl27ahjHkuABd2uenatKGPeC0AF3e45tm2oYt2LQAX'
                );
                audioRef.current.volume = 0.4;
            }
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
        } catch {}
    }, []);

    const fetchNotifications = useCallback(async () => {
        if (!user) return;
        try {
            const { data } = await axios.get('/api/notifications', { withCredentials: true });
            setNotifications(data);
            const unreadCount = data.filter(n => !n.isRead).length;
            if (unreadCount > prevCountRef.current) {
                playSound();
            }
            prevCountRef.current = unreadCount;
        } catch {}
    }, [user, playSound]);

    useEffect(() => {
        if (!user) {
            setNotifications([]);
            prevCountRef.current = 0;
            return;
        }
        fetchNotifications();
        const interval = setInterval(fetchNotifications, POLL_INTERVAL);
        return () => clearInterval(interval);
    }, [user, fetchNotifications]);

    const markRead = useCallback(async (id) => {
        try {
            await axios.post(`/api/notifications/read/${id}`, {}, { withCredentials: true });
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
            prevCountRef.current = Math.max(0, prevCountRef.current - 1);
        } catch {}
    }, []);

    const markAllRead = useCallback(async () => {
        try {
            await axios.post('/api/notifications/read-all', {}, { withCredentials: true });
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
            prevCountRef.current = 0;
        } catch {}
    }, []);

    const unreadCount = notifications.filter(n => !n.isRead).length;

    return { notifications, unreadCount, markRead, markAllRead, refresh: fetchNotifications };
}
