import { useInfiniteQuery } from '@tanstack/react-query'
import { searchApi } from '@/lib/api'

export function useBookSearch(query: string) {
  return useInfiniteQuery({
    queryKey: ['bookSearch', query],
    queryFn: ({ pageParam }) => searchApi.books(query, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const nextStart = lastPage.start + lastPage.display
      return nextStart <= lastPage.total ? nextStart : undefined
    },
    enabled: query.length >= 2,
    staleTime: 1000 * 60 * 5,
  })
}
