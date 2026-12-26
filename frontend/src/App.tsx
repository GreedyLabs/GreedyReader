import { useEffect, useRef, type ReactNode } from 'react'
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

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-4 py-6">
      <div className="grid min-h-[13.5rem] w-full max-w-[23rem] place-items-center rounded-2xl border border-[#dce1e6] bg-white p-5 text-[#171a1e] shadow-[0_1px_2px_#14191f0a,0_12px_36px_#14191f0d] sm:p-[30px]">
        {children}
      </div>
    </main>
  )
}

function AuthProgress() {
  return (
    <AuthShell>
      <p role="status" className="flex flex-col items-center gap-2.5 text-center text-sm font-medium leading-[1.5] text-[#606871]">
        <span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-[#dce1e6] border-t-[#2a664e] motion-safe:animate-spin" />
        로그인 중…
      </p>
    </AuthShell>
  )
}

// 로그인 안 된 상태면 /sign-in 으로 보내는 래퍼
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, authentikUnavailable } = useReaderAuth()
  if (!isLoaded) return <AuthProgress />
  if (authentikUnavailable) return <Navigate to="/sign-in?authentik_error=login" replace />
  if (!isSignedIn) return <Navigate to="/sign-in" replace />
  return <>{children}</>
}

function SignInPage() {
  const { isLoaded, isSignedIn, authentikEnabled, authentikUnavailable } = useReaderAuth()
  const [params] = useSearchParams()
  const failure = params.get('authentik_error')
  const signedOut = params.get('signed_out') === '1'
  const canSignIn = isLoaded && !isSignedIn && authentikEnabled && !authentikUnavailable
  const redirecting = !failure && !signedOut
  const hasRedirected = useRef(false)

  useEffect(() => {
    if (!redirecting || hasRedirected.current) return
    hasRedirected.current = true
    window.location.replace(authentikApi.loginUrl)
  }, [redirecting])

  if (redirecting) return null
  if (isSignedIn) return <Navigate to="/" replace />
  if (!isLoaded) return <AuthProgress />

  const failed = Boolean(failure) || !canSignIn
  const title = !canSignIn
    ? '로그인 서비스에 연결할 수 없습니다'
    : failure ? '로그인을 완료하지 못했습니다' : '로그아웃했습니다'
  const actionClassName = 'inline-flex min-h-11 w-full items-center justify-center rounded-[10px] bg-[#2a664e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#214f3d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2a664e]'

  return (
    <AuthShell>
      <section aria-labelledby="sign-in-state" className="flex w-full flex-col items-center gap-5 text-center">
        <div role={failed ? 'alert' : 'status'}>
          <h1 id="sign-in-state" className="text-lg font-semibold leading-snug tracking-tight">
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
    </AuthShell>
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
