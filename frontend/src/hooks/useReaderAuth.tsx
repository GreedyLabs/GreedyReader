import { createContext, type ReactNode, useContext, useEffect, useRef } from 'react'
import { useAuth, useClerk } from '@clerk/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { authentikApi } from '@/lib/api'

type ReaderAuth = {
  isLoaded: boolean
  isSignedIn: boolean
  authentikEnabled: boolean
  authentikSession: boolean
  linked: boolean
  getToken: () => Promise<string | null>
  linkAuthentik: () => Promise<void>
  signOutAuthentik: () => Promise<void>
}

const ReaderAuthContext = createContext<ReaderAuth | null>(null)

export function ReaderAuthProvider({ children }: { children: ReactNode }) {
  const clerk = useClerk()
  const auth = useAuth()
  const queryClient = useQueryClient()
  const previousClerkUser = useRef(auth.userId)
  const session = useQuery({
    queryKey: ['reader-auth', auth.userId],
    queryFn: async () => authentikApi.getSession(auth.isSignedIn ? await auth.getToken() : null),
    retry: false,
    staleTime: 30_000,
  })
  const authentikSession = session.data?.authenticated ?? false

  useEffect(() => {
    if (previousClerkUser.current === auth.userId) return
    previousClerkUser.current = auth.userId
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'reader-auth' })
  }, [auth.userId, queryClient])

  const linkAuthentik = async () => {
    const token = await auth.getToken()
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
      isLoaded: !session.isPending && (authentikSession || auth.isLoaded),
      isSignedIn: Boolean(auth.isSignedIn || authentikSession),
      authentikEnabled: session.data?.authentikEnabled ?? false,
      authentikSession,
      linked: session.data?.linked ?? false,
      getToken: async () => authentikSession ? null : auth.getToken(),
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
