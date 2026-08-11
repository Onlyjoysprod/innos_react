import type { Tariff, TariffPlan } from '@innos/api'

export interface TariffPlanGroup {
  plan: TariffPlan
  variants: Tariff[]
}

// Multiple duration-variants of the same plan share plan.id and an identical
// nested plan object (see tariff.ts's own comment) — group them so the plan's
// limits render once with its price/duration variants listed underneath,
// sorted cheapest-first both within a group and across groups.
export function groupTariffsByPlan(tariffs: Tariff[]): TariffPlanGroup[] {
  const groups = new Map<number, TariffPlanGroup>()

  for (const tariff of tariffs) {
    if (tariff.plan.is_trial) continue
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
  result.sort((a, b) => priceOf(a.variants[0]) - priceOf(b.variants[0]))

  return result
}
