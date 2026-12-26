import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { booksApi } from '@/lib/api'
import type { Book } from '@/types'

export function useBooks() {
  return useQuery({
    queryKey: ['books'],
    queryFn: async () => {
      const res = await booksApi.getAll()
      return res.data
    },
  })
}

export function useCreateBook() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: Omit<Book, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      const res = await booksApi.create(data)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['books'] })
    },
  })
}

export function useUpdateBook() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Book> }) => {
      const res = await booksApi.update(id, data)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['books'] })
    },
  })
}

export function useDeleteBook() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await booksApi.delete(id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['books'] })
    },
  })
}
