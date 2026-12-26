import { createBrowserRouter, RouterProvider, Navigate, useSearchParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Layout from '@/components/Layout'
import BooksPage from '@/pages/BooksPage'
import BookDetailPage from '@/pages/BookDetailPage'
import AIPage from '@/pages/AIPage'
import StatsPage from '@/pages/StatsPage'
import { ReaderAuthProvider, useReaderAuth } from '@/hooks/useReaderAuth'
import { authentikApi } from '@/lib/api'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60 * 5, retry: 1 } },
})

// 로그인 안 된 상태면 /sign-in 으로 보내는 래퍼
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useReaderAuth()
  if (!isLoaded) return (
    <div className="h-screen flex items-center justify-center text-gray-400">
      로딩 중...
    </div>
  )
  if (!isSignedIn) return <Navigate to="/sign-in" replace />
  return <>{children}</>
}

function SignInPage() {
  const { isLoaded, isSignedIn, authentikEnabled, authentikUnavailable } = useReaderAuth()
  const [params] = useSearchParams()
  const failure = params.get('authentik_error')
  if (isSignedIn) return <Navigate to="/" replace />

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 p-5">
      <h1 className="text-xl font-bold gradient-brand-text">GreedyReader</h1>
      {!isLoaded && <p role="status" className="text-sm text-gray-600">로딩 중...</p>}
      {failure && (
        <p role="alert" className="max-w-sm text-sm text-red-700">
          Authentik 로그인에 실패했습니다. 다시 시도해 주세요.
        </p>
      )}
      {authentikEnabled && (
        <a href={authentikApi.loginUrl} className="rounded-md gradient-brand px-5 py-2.5 text-sm font-medium text-white">
          Authentik으로 로그인
        </a>
      )}
      {authentikUnavailable && (
        <div role="status" className="max-w-sm space-y-2 text-center text-sm text-gray-700">
          <p>Authentik 연결 상태를 확인할 수 없습니다.</p>
          <button type="button" onClick={() => window.location.reload()} className="font-medium text-violet-700 underline">
            다시 시도
          </button>
        </div>
      )}
    </div>
  )
}

const router = createBrowserRouter([
  {
    path: '/sign-in/*',
    element: <SignInPage />,
  },
  {
    path: '/',
    element: <ProtectedRoute><Layout /></ProtectedRoute>,
    children: [
      { index: true, element: <BooksPage /> },
      { path: 'books/:id', element: <BookDetailPage /> },
      { path: 'stats', element: <StatsPage /> },
      { path: 'ai', element: <AIPage /> },
    ],
  },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ReaderAuthProvider>
        <RouterProvider router={router} />
      </ReaderAuthProvider>
    </QueryClientProvider>
  )
}
