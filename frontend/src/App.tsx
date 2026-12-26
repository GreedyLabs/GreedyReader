import { useEffect, useRef } from 'react'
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

function AuthProgress({ message }: { message: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-gray-50 px-6">
      <p role="status" className="flex items-center gap-2.5 text-sm text-gray-600">
        <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border-2 border-violet-200 border-t-violet-700 motion-safe:animate-spin" />
        {message}
      </p>
    </main>
  )
}

// 로그인 안 된 상태면 /sign-in 으로 보내는 래퍼
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useReaderAuth()
  if (!isLoaded) return <AuthProgress message="로그인 상태 확인 중…" />
  if (!isSignedIn) return <Navigate to="/sign-in" replace />
  return <>{children}</>
}

function SignInPage() {
  const { isLoaded, isSignedIn, authentikEnabled, authentikUnavailable } = useReaderAuth()
  const [params] = useSearchParams()
  const failure = params.get('authentik_error')
  const signedOut = params.get('signed_out') === '1'
  const canSignIn = isLoaded && !isSignedIn && authentikEnabled && !authentikUnavailable
  const redirecting = canSignIn && !failure && !signedOut
  const hasRedirected = useRef(false)

  useEffect(() => {
    if (!redirecting || hasRedirected.current) return
    hasRedirected.current = true
    window.location.replace(authentikApi.loginUrl)
  }, [redirecting])

  if (isSignedIn) return <Navigate to="/" replace />
  if (!isLoaded) return <AuthProgress message="로그인 상태 확인 중…" />
  if (redirecting) return <AuthProgress message="로그인 화면으로 이동 중…" />

  const failed = Boolean(failure) || !canSignIn
  const title = !canSignIn
    ? '로그인 서비스에 연결할 수 없습니다'
    : failure ? '로그인을 완료하지 못했습니다' : '로그아웃했습니다'
  const actionClassName = 'mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700'

  return (
    <main className="grid min-h-dvh place-items-center bg-gray-50 px-5 py-10">
      <section aria-labelledby="sign-in-state" className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <img src="/ico_a2.svg" alt="" width={32} height={32} className="shrink-0" />
          <p className="text-sm font-semibold text-violet-900">GreedyReader</p>
        </div>
        <div role={failed ? 'alert' : 'status'} className="mt-5">
          <h1 id="sign-in-state" className="text-xl font-semibold leading-snug tracking-tight text-gray-900">
            {title}
          </h1>
        </div>
        {canSignIn ? (
          <a href={authentikApi.loginUrl} className={actionClassName}>다시 로그인</a>
        ) : (
          <button type="button" onClick={() => window.location.reload()} className={actionClassName}>
            다시 시도
          </button>
        )}
      </section>
    </main>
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
