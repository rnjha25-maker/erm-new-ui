import { useCallback, useEffect, useRef, useState } from 'react'
import { USE_API, notificationApi } from '../api'

const POLL_INTERVAL_MS = 60_000 // poll every 60s
const ERROR_MUTE_MS = 5 * 60_000 // mute repeated console errors for 5 min

/**
 * Live notifications with polling.
 *
 * Fetches GET /erm/notifications on mount, then every 60s. On error it falls
 * back to the last good list (never throws to the UI) and mutes console spam
 * for 5 minutes so a flaky endpoint doesn't flood the log. Also refetches when
 * another part of the app dispatches `erm:notifications-refresh` (e.g. after a
 * decision), and exposes mark-read / mark-all-read.
 *
 * Inert when USE_API is off — returns an empty, idle state.
 */
export function useLiveNotifications() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(USE_API)
  const lastErrorAt = useRef(0)
  const mounted = useRef(true)

  const toList = (data) =>
    Array.isArray(data) ? data : (data?.content ?? data?.notifications ?? data?.data ?? [])

  const fetchNow = useCallback(async () => {
    if (!USE_API) return
    try {
      const data = await notificationApi.getNotifications()
      if (!mounted.current) return
      setItems(toList(data))
    } catch (err) {
      // Keep the last good list; mute repeated console errors for 5 minutes.
      const now = Date.now()
      if (now - lastErrorAt.current > ERROR_MUTE_MS) {
        lastErrorAt.current = now
        // eslint-disable-next-line no-console
        console.warn('Notifications poll failed; keeping last list.', err?.message ?? err)
      }
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    if (!USE_API) {
      setLoading(false)
      return () => {
        mounted.current = false
      }
    }

    fetchNow()
    const timer = setInterval(fetchNow, POLL_INTERVAL_MS)
    const onRefresh = () => fetchNow()
    window.addEventListener('erm:notifications-refresh', onRefresh)

    return () => {
      mounted.current = false
      clearInterval(timer)
      window.removeEventListener('erm:notifications-refresh', onRefresh)
    }
  }, [fetchNow])

  const markRead = useCallback(
    async (id) => {
      // Optimistic: flip local state, then persist.
      setItems((cur) => cur.map((n) => (notifId(n) === id ? { ...n, read: true, isRead: true } : n)))
      try {
        await notificationApi.markNotificationRead(id)
      } catch {
        /* a failed persist is corrected on the next poll */
      }
    },
    [],
  )

  const markAllRead = useCallback(async () => {
    setItems((cur) => cur.map((n) => ({ ...n, read: true, isRead: true })))
    try {
      await notificationApi.markAllNotificationsRead()
    } catch {
      /* corrected on next poll */
    }
  }, [])

  const unreadCount = items.filter((n) => !(n.read || n.isRead)).length

  return { items, unreadCount, loading, refetch: fetchNow, markRead, markAllRead }
}

/** The stable id of a notification across the backend's naming variants. */
export function notifId(n) {
  return n?.notificationId ?? n?.id ?? n?.notification_id
}
