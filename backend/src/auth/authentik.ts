import type { CookieOptions, Request } from 'express'
import * as oidc from 'openid-client'

export const authentikCallbackPath = '/api/auth/authentik/callback'

export function readAuthCookie(req: Request, name: string) {
  const prefix = `${name}=`
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))
  const value = cookie?.slice(prefix.length)
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined
}

export function readAuthentikConfig() {
  const { AUTHENTIK_ISSUER, AUTHENTIK_CLIENT_ID, AUTHENTIK_CLIENT_SECRET, AUTHENTIK_REDIRECT_URI } = process.env
  if (![AUTHENTIK_ISSUER, AUTHENTIK_CLIENT_ID, AUTHENTIK_CLIENT_SECRET, AUTHENTIK_REDIRECT_URI].some(Boolean)) {
    return null
  }
  if (!AUTHENTIK_ISSUER || !AUTHENTIK_CLIENT_ID || !AUTHENTIK_CLIENT_SECRET || !AUTHENTIK_REDIRECT_URI) {
    throw new Error('GreedyReader requires all four Authentik OIDC settings')
  }

  const issuer = new URL(AUTHENTIK_ISSUER)
  const redirectUri = new URL(AUTHENTIK_REDIRECT_URI)
  const localCallback = redirectUri.protocol === 'http:' && redirectUri.hostname === 'localhost'
  if (issuer.protocol !== 'https:' || issuer.username || issuer.password || issuer.search || issuer.hash ||
      redirectUri.pathname !== authentikCallbackPath || redirectUri.username || redirectUri.password ||
      redirectUri.search || redirectUri.hash || (redirectUri.protocol !== 'https:' && !localCallback)) {
    throw new Error('Invalid GreedyReader Authentik issuer or callback URI')
  }

  let client: Promise<oidc.Configuration> | undefined
  const getClient = () => {
    client ??= oidc.discovery(issuer, AUTHENTIK_CLIENT_ID, AUTHENTIK_CLIENT_SECRET, oidc.ClientSecretBasic(), {
      execute: [oidc.enableNonRepudiationChecks],
    }).catch((error: unknown) => {
      client = undefined
      throw error
    })
    return client
  }
  const secure = !localCallback
  // The __Host- prefix prevents sibling domains from setting either production cookie.
  const prefix = secure ? '__Host-' : ''
  const cookie: CookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: secure ? '/' : '/api' }
  return {
    issuer: issuer.href,
    redirectUri,
    cookie,
    flowCookie: prefix + 'greedyreader_oidc_state',
    sessionCookie: prefix + 'greedyreader_session',
    getClient,
  }
}

export type AuthentikConfig = NonNullable<ReturnType<typeof readAuthentikConfig>>
