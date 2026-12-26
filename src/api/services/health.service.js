/**
 * Health checks — connectivity probes for the ERM and org backends.
 */

import { get } from '../client'

export const getErmHealth = () => get('/erm/health', { auth: false })
export const getOrgHealth = () => get('/org/health', { auth: false })
