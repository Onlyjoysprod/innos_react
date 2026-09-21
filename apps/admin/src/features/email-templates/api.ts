import {
  useV1EmailTemplatesCreate,
  useV1EmailTemplatesDestroy,
  useV1EmailTemplatesList,
  useV1EmailTemplatesPartialUpdate,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

export const emailTemplatesQueryKey = ['/api/v1/email-templates/']

export { useV1EmailTemplatesList as useEmailTemplatesList }

function useInvalidateEmailTemplates() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: emailTemplatesQueryKey })
}

export function useCreateEmailTemplate() {
  const invalidate = useInvalidateEmailTemplates()
  return useV1EmailTemplatesCreate({ mutation: { onSuccess: invalidate } })
}

export function useUpdateEmailTemplate() {
  const invalidate = useInvalidateEmailTemplates()
  return useV1EmailTemplatesPartialUpdate({ mutation: { onSuccess: invalidate } })
}

export function useDeleteEmailTemplate() {
  const invalidate = useInvalidateEmailTemplates()
  return useV1EmailTemplatesDestroy({ mutation: { onSuccess: invalidate } })
}

// Активация одного шаблона автоматически деактивирует другой активный
// шаблон того же типа (backend: EmailTemplate.save()) — достаточно простого
// PATCH{is_active: true}, не нужно дополнительно делать PATCH для предыдущего.
export function useActivateEmailTemplate() {
  const mutation = useUpdateEmailTemplate()
  return {
    ...mutation,
    mutateAsync: (id: number) => mutation.mutateAsync({ id, data: { is_active: true } }),
  }
}
