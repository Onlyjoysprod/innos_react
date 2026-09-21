import { CurrencyEnum, LanguageEnum } from '@innos/api'
import type { TFunction } from 'i18next'
import { z } from 'zod'

// Общее между ProfilePage (редактирование) и RegisterPage (опциональный блок
// при регистрации) — одни и те же поля, одни и те же ограничения, единый источник истины.

export const childAgeSchema = z.object({
  child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
  child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
})

export type ChildAgeFormValues = z.infer<typeof childAgeSchema>

export const legalInfoSchema = z.object({
  legal_name: z.string().max(500).optional(),
  inn: z.string().optional(),
  ogrn: z.string().max(15).optional(),
  legal_address: z.string().max(500).optional(),
})

export type LegalInfoFormValues = z.infer<typeof legalInfoSchema>

export const accountDefaultsSchema = z.object({
  timezone: z.string().min(1),
  currency: z.string().min(1),
  language: z.string().min(1),
  check_in_time: z.string().min(1),
  check_out_time: z.string().min(1),
})

export type AccountDefaultsFormValues = z.infer<typeof accountDefaultsSchema>

export function getCurrencyOptions(t: TFunction) {
  return Object.values(CurrencyEnum).map((value) => ({
    value,
    label: t(`profile.currency.${value}`, { defaultValue: value }),
  }))
}

export function getLanguageOptions(t: TFunction) {
  return Object.values(LanguageEnum).map((value) => ({
    value,
    label: t(`profile.language.${value}`, { defaultValue: value }),
  }))
}
