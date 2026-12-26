import type { Book, Memo, BookSearchPage, ApiResponse } from '@/types'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Unknown error' }))
    throw new Error(error.message ?? `HTTP ${response.status}`)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export const authentikApi = {
  loginUrl: `${BASE_URL}/api/auth/authentik/login`,
  getSession: async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    try {
      return await request<{
        authentikEnabled: boolean
        authenticated: boolean
      }>('/api/auth/session', { signal: controller.signal })
    } finally {
      clearTimeout(timer)
    }
  },
  logout: () => request<undefined>('/api/auth/authentik/logout', { method: 'POST' }),
}

export const booksApi = {
  getAll: () =>
    request<ApiResponse<Book[]>>('/api/v1/books'),
  getOne: (id: string) =>
    request<ApiResponse<Book>>(`/api/v1/books/${id}`),
  create: (data: Omit<Book, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) =>
    request<ApiResponse<Book>>('/api/v1/books', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<Book>) =>
    request<ApiResponse<Book>>(`/api/v1/books/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<undefined>(`/api/v1/books/${id}`, { method: 'DELETE' }),
}

export const searchApi = {
  books: (query: string, start = 1) =>
    request<BookSearchPage>(
      `/api/v1/search/books?query=${encodeURIComponent(query)}&start=${start}`,
    ),
}

export const memosApi = {
  getAll: (bookId: string) =>
    request<ApiResponse<Memo[]>>(`/api/v1/books/${bookId}/memos`),
  create: (bookId: string, data: Omit<Memo, 'id' | 'bookId' | 'createdAt'>) =>
    request<ApiResponse<Memo>>(`/api/v1/books/${bookId}/memos`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  delete: (bookId: string, memoId: string) =>
    request<undefined>(`/api/v1/books/${bookId}/memos/${memoId}`, {
      method: 'DELETE',
    }),
}
