import { createContext, type ReactNode, useContext } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { authentikApi } from '@/lib/api'

type ReaderAuth = {
  isLoaded: boolean
  isSignedIn: boolean
  authentikEnabled: boolean
  authentikUnavailable: boolean
  signOut: () => Promise<void>
}

const ReaderAuthContext = createContext<ReaderAuth | null>(null)

export function ReaderAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const session = useQuery({
    queryKey: ['reader-auth', 'session'],
    queryFn: authentikApi.getSession,
    networkMode: 'always',
    retry: false,
    staleTime: 30_000,
  })

  async function signOut() {
    await authentikApi.logout()
    queryClient.clear()
    window.location.replace('/sign-in?signed_out=1')
  }

  return (
    <ReaderAuthContext.Provider value={{
      isLoaded: !session.isPending,
      isSignedIn: session.data?.authenticated ?? false,
      authentikEnabled: session.data?.authentikEnabled ?? false,
      authentikUnavailable: session.isError || session.data?.authentikEnabled === false,
      signOut,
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
