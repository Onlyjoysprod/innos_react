import {
  httpClient,
  v1HotelsMediaCreate,
  v1HotelsMediaDestroy,
  v1HotelsMediaList,
  v1HotelsMediaPartialUpdate,
  v1UnitCategoriesMediaCreate,
  v1UnitCategoriesMediaDestroy,
  v1UnitCategoriesMediaList,
  v1UnitCategoriesMediaPartialUpdate,
  v1UnitsMediaCreate,
  v1UnitsMediaDestroy,
  v1UnitsMediaList,
  v1UnitsMediaPartialUpdate,
  v1UploadsLimitsRetrieve,
  type PatchedUploadRequest,
  type Upload,
  type UploadLimits,
} from '@innos/api'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export type UploadParentType = 'hotel' | 'unit' | 'category'

export type { UploadLimits }

export function getUploadLimits(): Promise<UploadLimits> {
  return v1UploadsLimitsRetrieve()
}

const LIST_MEDIA_BY_PARENT: Record<UploadParentType, (id: number) => Promise<Upload[]>> = {
  hotel: (id) => v1HotelsMediaList(id),
  unit: (id) => v1UnitsMediaList(id),
  category: (id) => v1UnitCategoriesMediaList(id),
}

export function listMedia(parentType: UploadParentType, parentId: number): Promise<Upload[]> {
  return LIST_MEDIA_BY_PARENT[parentType](parentId)
}

export interface UploadMediaFileMeta {
  media_type?: 'image' | 'video' | 'document' | 'audio'
  alt_text?: string
  order?: number
  is_main?: boolean
  is_logo?: boolean
}

const CREATE_MEDIA_BY_PARENT: Record<
  UploadParentType,
  (id: number, file: File[], metadata: string) => Promise<Upload[]>
> = {
  hotel: (id, file, metadata) => v1HotelsMediaCreate(id, { file, metadata }),
  unit: (id, file, metadata) => v1UnitsMediaCreate(id, { file, metadata }),
  category: (id, file, metadata) => v1UnitCategoriesMediaCreate(id, { file, metadata }),
}

export function uploadMedia(
  parentType: UploadParentType,
  parentId: number,
  files: File[],
  metadata: UploadMediaFileMeta[] = [],
): Promise<Upload[]> {
  return CREATE_MEDIA_BY_PARENT[parentType](parentId, files, JSON.stringify(metadata))
}

export type UpdateMediaPayload = PatchedUploadRequest

const UPDATE_MEDIA_BY_PARENT: Record<
  UploadParentType,
  (id: number, mediaId: number, payload: UpdateMediaPayload) => Promise<Upload>
> = {
  hotel: (id, mediaId, payload) => v1HotelsMediaPartialUpdate(id, mediaId, payload),
  unit: (id, mediaId, payload) => v1UnitsMediaPartialUpdate(id, mediaId, payload),
  category: (id, mediaId, payload) => v1UnitCategoriesMediaPartialUpdate(id, mediaId, payload),
}

export function updateMedia(
  parentType: UploadParentType,
  parentId: number,
  mediaId: number,
  payload: UpdateMediaPayload,
): Promise<Upload> {
  return UPDATE_MEDIA_BY_PARENT[parentType](parentId, mediaId, payload)
}

const DELETE_MEDIA_BY_PARENT: Record<UploadParentType, (id: number, mediaId: number) => Promise<void>> = {
  hotel: v1HotelsMediaDestroy,
  unit: v1UnitsMediaDestroy,
  category: v1UnitCategoriesMediaDestroy,
}

export function deleteMedia(
  parentType: UploadParentType,
  parentId: number,
  mediaId: number,
): Promise<void> {
  return DELETE_MEDIA_BY_PARENT[parentType](parentId, mediaId)
}

export function uploadAvatar(file: File): Promise<Upload> {
  const formData = new FormData()
  formData.append('file', file)
  return httpClient<Upload>('/api/v1/users/me/avatar/', {
    method: 'POST',
    body: formData,
  })
}

export function deleteAvatar(): Promise<void> {
  return httpClient<void>('/api/v1/users/me/avatar/', { method: 'DELETE' })
}

export function mediaQueryKey(parentType: UploadParentType, parentId: number) {
  return ['media', parentType, parentId] as const
}

export function useMediaList(parentType: UploadParentType, parentId: number, enabled = true) {
  return useQuery({
    queryKey: mediaQueryKey(parentType, parentId),
    queryFn: () => listMedia(parentType, parentId),
    enabled: enabled && parentId > 0,
  })
}

export function useUploadMedia(parentType: UploadParentType, parentId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: { files: File[]; metadata?: UploadMediaFileMeta[] }) =>
      uploadMedia(parentType, parentId, params.files, params.metadata),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: mediaQueryKey(parentType, parentId) }),
  })
}

export function useUpdateMedia(parentType: UploadParentType, parentId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: { mediaId: number; payload: UpdateMediaPayload }) =>
      updateMedia(parentType, parentId, params.mediaId, params.payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: mediaQueryKey(parentType, parentId) }),
  })
}

export function useDeleteMedia(parentType: UploadParentType, parentId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (mediaId: number) => deleteMedia(parentType, parentId, mediaId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: mediaQueryKey(parentType, parentId) }),
  })
}

export function useUploadLimits() {
  return useQuery({
    queryKey: ['upload-limits'],
    queryFn: getUploadLimits,
    staleTime: Infinity,
  })
}
