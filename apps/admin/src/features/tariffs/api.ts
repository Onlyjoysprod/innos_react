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

// Тот же паттерн, что и поиск текущего плана в TariffCatalogGrid — у пользователя
// хранится только id тарифа, его план (с полями лимита max_*) запрашивается
// отдельно. Используется страницами списков, чтобы показать использование
// "текущее / лимит" рядом с кнопкой добавления; undefined/null в полях max_*
// означает, что этот ресурс не ограничен.
export function useCurrentTariffPlan() {
  const { data: me } = useV1UsersMeRetrieve()
  const tariffQuery = useV1TariffsRetrieve(me?.tariff ?? 0, { query: { enabled: me?.tariff != null } })
  return tariffQuery.data?.plan
}

// TariffViewSet.queryset уже фильтрует is_active=True, is_for_all=True на
// стороне сервера — trial-план (только для регистрации) вместо этого исключается
// на клиенте в groupTariffsByPlan, так как одного is_for_all недостаточно, чтобы его отсечь.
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

// Вызывать, когда покупка реально завершена (путь через баланс разрешается
// синхронно; путь через redirect-провайдера — только после того, как опрос
// подтвердит status=paid), чтобы бейдж в шапке/страница профиля подхватили новый тариф.
export function useInvalidateSubscriptionData() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: getV1DashboardStatsRetrieveQueryKey() })
    queryClient.invalidateQueries({ queryKey: getV1UsersMeRetrieveQueryKey() })
  }
}
