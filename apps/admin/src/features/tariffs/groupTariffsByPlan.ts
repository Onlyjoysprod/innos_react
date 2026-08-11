import type { Tariff, TariffPlan } from '@innos/api'

export interface TariffPlanGroup {
  plan: TariffPlan
  variants: Tariff[]
}

// Multiple duration-variants of the same plan share plan.id and an identical
// nested plan object (see tariff.ts's own comment) — group them so the plan's
// limits render once with its price/duration variants listed underneath,
// sorted cheapest-first both within a group and across groups.
//
// The trial plan is registration-only by default (excluded here) — the
// post-registration welcome prompt is the one place it's shown, always
// pinned first regardless of price, via includeTrial.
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
