import { useEffect, type ReactNode } from 'react'
import { createBrowserRouter, RouterProvider, Link, Navigate, useSearchParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Layout from '@/components/Layout'
import BooksPage from '@/pages/BooksPage'
import BookDetailPage from '@/pages/BookDetailPage'
import AIPage from '@/pages/AIPage'
import StatsPage from '@/pages/StatsPage'
import { ReaderAuthProvider, useReaderAuth } from '@/hooks/useReaderAuth'
import { authentikApi } from '@/lib/api'
import { redirectAfterPaint, signInMessage } from './sign-in-progress'
import './auth-progress.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60 * 5, retry: 1 } },
})

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="reader-auth-shell">
      <div className="reader-auth-card">
        {children}
      </div>
    </main>
  )
}

function AuthProgress() {
  const { lang, text } = signInMessage()
  return (
    <AuthShell>
      <p role="status" className="reader-auth-progress" lang={lang}>
        <span className="reader-auth-spinner" aria-hidden="true"><span /><span /><span /></span>
        {text}
      </p>
    </AuthShell>
  )
}

// 로그인 안 된 상태면 /sign-in 으로 보내는 래퍼
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, authentikUnavailable } = useReaderAuth()
  if (!isLoaded) return <AuthProgress />
  if (!isSignedIn) {
    return <Navigate to={authentikUnavailable ? '/sign-in?authentik_error=login' : '/sign-in'} replace />
  }
  return <>{children}</>
}

function SignInPage() {
  const { isLoaded, isSignedIn, authentikEnabled, authentikUnavailable } = useReaderAuth()
  const [params] = useSearchParams()
  const failure = params.get('authentik_error')
  const signedOut = params.get('signed_out') === '1'
  const canSignIn = isLoaded && !isSignedIn && authentikEnabled && !authentikUnavailable
  const redirecting = !failure && !signedOut

  useEffect(() => {
    if (redirecting) return redirectAfterPaint(authentikApi.loginUrl)
  }, [redirecting])

  if (redirecting) return <AuthProgress />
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
          <Link to="/sign-in" replace className={actionClassName}>다시 로그인</Link>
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
