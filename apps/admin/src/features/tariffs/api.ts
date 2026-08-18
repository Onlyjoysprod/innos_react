import {
  getV1DashboardStatsRetrieveQueryKey,
  getV1UsersMeRetrieveQueryKey,
  useV1PaymentProvidersList,
  useV1TariffsList,
  useV1TariffsRetrieve,
  useV1TariffsSubscribeCreate,
  useV1UsersMeRetrieve,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

// Same pattern as TariffCatalogGrid's current-plan lookup — the user only
// carries a tariff id, its plan (with the max_* limit fields) is a separate
// fetch. Used by list pages to show "current / limit" usage next to the Add
// button; undefined/null max_* fields mean that resource isn't limited.
export function useCurrentTariffPlan() {
  const { data: me } = useV1UsersMeRetrieve()
  const tariffQuery = useV1TariffsRetrieve(me?.tariff ?? 0, { query: { enabled: me?.tariff != null } })
  return tariffQuery.data?.plan
}

// TariffViewSet.queryset already filters is_active=True, is_for_all=True
// server-side — the trial plan (registration-only) is excluded client-side
// in groupTariffsByPlan instead, since is_for_all alone doesn't rule it out.
export function useTariffsList() {
  return useV1TariffsList()
}

export function useActivePaymentProviders() {
  const query = useV1PaymentProvidersList()
  return { ...query, data: query.data?.results.filter((provider) => provider.is_active) ?? [] }
}

export function useSubscribeTariff() {
  return useV1TariffsSubscribeCreate()
}

// Call once a purchase actually completes (balance path resolves
// synchronously; the redirect-provider path only after polling confirms
// status=paid) so the header badge/profile page pick up the new tariff.
export function useInvalidateSubscriptionData() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: getV1DashboardStatsRetrieveQueryKey() })
    queryClient.invalidateQueries({ queryKey: getV1UsersMeRetrieveQueryKey() })
  }
}
