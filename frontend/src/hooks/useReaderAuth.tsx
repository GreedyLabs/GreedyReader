import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { useAuth, useClerk } from '@clerk/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { authentikApi } from '@/lib/api'

type ReaderAuth = {
  isLoaded: boolean
  isSignedIn: boolean
  authentikEnabled: boolean
  authentikSession: boolean
  authentikUnavailable: boolean
  clerkDelayed: boolean
  linked: boolean
  getToken: () => Promise<string | null>
  linkAuthentik: () => Promise<void>
  signOutAuthentik: () => Promise<void>
}

const ReaderAuthContext = createContext<ReaderAuth | null>(null)
const clerkTimeoutMs = 5000

async function getClerkTokenWithTimeout(getToken: () => Promise<string | null>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      getToken(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('기존 로그인 세션을 확인하는 데 시간이 걸리고 있습니다.')), clerkTimeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export function ReaderAuthProvider({ children }: { children: ReactNode }) {
  const clerk = useClerk()
  const auth = useAuth()
  const queryClient = useQueryClient()
  const previousClerkUser = useRef(auth.userId)
  const [clerkTimedOut, setClerkTimedOut] = useState(false)
  const clerkDelayed = clerkTimedOut && !auth.isLoaded
  const session = useQuery({
    queryKey: ['reader-auth', 'session'],
    queryFn: () => authentikApi.getSession(null),
    networkMode: 'always',
    retry: false,
    staleTime: 30_000,
  })
  const authentikSession = session.data?.authenticated ?? false
  const clerkLink = useQuery({
    queryKey: ['reader-auth', 'clerk-link', auth.userId],
    queryFn: async () => {
      const token = await getClerkTokenWithTimeout(auth.getToken)
      return token ? (await authentikApi.getSession(token)).linked : false
    },
    enabled: Boolean(session.data?.authentikEnabled && !authentikSession && auth.isSignedIn),
    networkMode: 'always',
    retry: false,
    staleTime: 30_000,
  })

  useEffect(() => {
    if (auth.isLoaded) return
    const timer = setTimeout(() => setClerkTimedOut(true), clerkTimeoutMs)
    return () => clearTimeout(timer)
  }, [auth.isLoaded])

  useEffect(() => {
    if (previousClerkUser.current === auth.userId) return
    previousClerkUser.current = auth.userId
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'reader-auth' })
  }, [auth.userId, queryClient])

  const linkAuthentik = async () => {
    const token = await getClerkTokenWithTimeout(auth.getToken)
    if (!token) throw new Error('기존 계정으로 로그인한 뒤 연결해 주세요')
    const { authorizationUrl } = await authentikApi.link(token)
    window.location.assign(authorizationUrl)
  }

  const signOutAuthentik = async () => {
    await authentikApi.logout()
    if (auth.isSignedIn) {
      await clerk.signOut({ redirectUrl: '/sign-in' })
    } else {
      window.location.assign('/sign-in')
    }
  }

  return (
    <ReaderAuthContext.Provider value={{
      isLoaded: !session.isPending && (authentikSession || auth.isLoaded || clerkDelayed),
      isSignedIn: Boolean(auth.isSignedIn || authentikSession),
      authentikEnabled: session.data?.authentikEnabled ?? false,
      authentikSession,
      authentikUnavailable: session.isError,
      clerkDelayed,
      linked: clerkLink.data ?? false,
      getToken: async () => authentikSession ? null : getClerkTokenWithTimeout(auth.getToken),
      linkAuthentik,
      signOutAuthentik,
    }}>
      {children}
    </ReaderAuthContext.Provider>
  )
}

export function useReaderAuth() {
  const auth = useContext(ReaderAuthContext)
  if (!auth) throw new Error('ReaderAuthProvider is missing')
  return auth
}
