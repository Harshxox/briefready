import {requireThat} from './model.js'

export type Privacy = {
  mode: 'Confidential' | 'Internal' | 'Public'
  device: 'personal' | 'trusted' | 'shared'
}
export const defaults: Readonly<Privacy> = Object.freeze({
  mode: 'Confidential', device: 'personal'
})

// Eligibility only. This module never sends, downloads or persists anything.
export function policy(settings: Privacy) {
  requireThat(settings && ['Confidential', 'Internal', 'Public'].includes(settings.mode)
    && ['personal','trusted','shared'].includes(settings.device), 'INVALID_POLICY')
  const shared = settings.device === 'shared'
  const localOnly = shared || settings.mode === 'Confidential'
  const eligible = !localOnly && settings.device === 'trusted'
  return {
    mode: settings.mode, device: settings.device, localOnly,
    canRequestAIConsent: !localOnly,
    canOfferSave: eligible, canReopen: eligible, canDownload: !shared,
    retentionDays: eligible ? 7 : 0
  }
}

export function sensitive(text: string) {
  return /[\w.+-]+@[\w.-]+\.\w+|(?:\+?\d[() -]?){9,}|https?:\/\/|(?:api[_ -]?key|bearer|password|secret|token)\s*[:= ]|<[^>]+>/i.test(text)
}
