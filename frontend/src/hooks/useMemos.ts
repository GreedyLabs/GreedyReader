import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { memosApi } from '@/lib/api'
import type { Memo } from '@/types'

export function useBookMemos(bookId: string) {
  return useQuery({
    queryKey: ['memos', bookId],
    queryFn: async () => {
      const res = await memosApi.getAll(bookId)
      return res.data
    },
  })
}

export function useCreateMemo(bookId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: Omit<Memo, 'id' | 'bookId' | 'createdAt'>) => {
      const res = await memosApi.create(bookId, data)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memos', bookId] })
      queryClient.invalidateQueries({ queryKey: ['books'] })
    },
  })
}

export function useDeleteMemo(bookId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (memoId: string) => {
      await memosApi.delete(bookId, memoId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memos', bookId] })
      queryClient.invalidateQueries({ queryKey: ['books'] })
    },
  })
}
