import {
  useV1WidgetConfigsCreate,
  useV1WidgetConfigsDestroy,
  useV1WidgetConfigsEmbedCodeRetrieve,
  useV1WidgetConfigsList,
  useV1WidgetConfigsPartialUpdate,
  useV1WidgetConfigsRegenerateKeyCreate,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

export const widgetConfigsQueryKey = ['/api/v1/widget-configs/']

export { useV1WidgetConfigsList as useWidgetConfigsList }
export { useV1WidgetConfigsEmbedCodeRetrieve as useWidgetEmbedCode }

function useInvalidateWidgetConfigs() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: widgetConfigsQueryKey })
}

export function useCreateWidgetConfig() {
  const invalidate = useInvalidateWidgetConfigs()
  return useV1WidgetConfigsCreate({ mutation: { onSuccess: invalidate } })
}

export function useUpdateWidgetConfig() {
  const invalidate = useInvalidateWidgetConfigs()
  return useV1WidgetConfigsPartialUpdate({ mutation: { onSuccess: invalidate } })
}

export function useDeleteWidgetConfig() {
  const invalidate = useInvalidateWidgetConfigs()
  return useV1WidgetConfigsDestroy({ mutation: { onSuccess: invalidate } })
}

export function useRegenerateWidgetKey() {
  const invalidate = useInvalidateWidgetConfigs()
  return useV1WidgetConfigsRegenerateKeyCreate({ mutation: { onSuccess: invalidate } })
}
