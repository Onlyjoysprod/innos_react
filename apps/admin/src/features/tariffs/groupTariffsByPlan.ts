import type { Tariff, TariffPlan } from '@innos/api'

export interface TariffPlanGroup {
  plan: TariffPlan
  variants: Tariff[]
}

// Несколько вариантов длительности одного и того же плана делят plan.id и
// идентичный вложенный объект plan (см. собственный комментарий tariff.ts) —
// группируем их так, чтобы лимиты плана отрисовывались один раз, а под ними
// перечислялись варианты цена/длительность, отсортированные от дешёвых к дорогим
// как внутри группы, так и между группами.
//
// Trial-план по умолчанию доступен только при регистрации (здесь исключается) —
// welcome-prompt после регистрации — единственное место, где он показывается,
// всегда закреплённым первым независимо от цены, через includeTrial.
export function groupTariffsByPlan(tariffs: Tariff[], includeTrial = false): TariffPlanGroup[] {
  const groups = new Map<number, TariffPlanGroup>()

  for (const tariff of tariffs) {
    if (tariff.plan.is_trial && !includeTrial) continue
    const existing = groups.get(tariff.plan.id)
    if (existing) {
      existing.variants.push(tariff)
    } else {
      groups.set(tariff.plan.id, { plan: tariff.plan, variants: [tariff] })
    }
  }

  const priceOf = (tariff: Tariff) => Number(tariff.price ?? 0)

  const result = Array.from(groups.values())
  for (const group of result) {
    group.variants.sort((a, b) => priceOf(a) - priceOf(b))
  }
  result.sort((a, b) => {
    if (a.plan.is_trial !== b.plan.is_trial) return a.plan.is_trial ? -1 : 1
    return priceOf(a.variants[0]) - priceOf(b.variants[0])
  })

  return result
}
