/**
 * Notifications — fetch + mark read.
 */

import { get, put } from '../client'

export const getNotifications = () => get('/erm/notifications')
export const markNotificationRead = (id) => put(`/erm/notifications/${id}/read`)
export const markAllNotificationsRead = () => put('/erm/notifications/read-all')
