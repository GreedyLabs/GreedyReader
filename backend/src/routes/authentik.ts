import { Router, type Request, type Response } from 'express'
import { getAuth } from '@clerk/express'
import * as oidc from 'openid-client'
import { type AuthentikConfig, readAuthCookie } from '../auth/authentik.js'
import {
  findOwner, flowDuration, getSessionOwner, hasLinkedAccount, issueSession, linkIdentity,
  revokeSession, saveFlow, sessionDuration, takeFlow,
} from '../auth/store.js'

function redirectWithError(res: Response, config: AuthentikConfig, error: string, linking = false) {
  const redirect = new URL(linking ? '/' : '/sign-in', config.redirectUri.origin)
  redirect.searchParams.set('authentik_error', error)
  res.redirect(redirect.href)
}

async function startFlow(res: Response, config: AuthentikConfig, clerkUserId: string | null) {
  const client = await config.getClient()
  const state = oidc.randomState()
  const verifier = oidc.randomPKCECodeVerifier()
  const nonce = oidc.randomNonce()
  const authorization = oidc.buildAuthorizationUrl(client, {
    redirect_uri: config.redirectUri.href,
    scope: 'openid profile email',
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256',
    state,
    nonce,
    ...(clerkUserId ? { prompt: 'login' } : {}),
  })
  saveFlow(state, verifier, nonce, clerkUserId)
  res.cookie(config.flowCookie, state, { ...config.cookie, maxAge: flowDuration })
  return authorization.href
}

function sameOrigin(req: Request, res: Response, config: AuthentikConfig) {
  if (req.get('Origin') === config.redirectUri.origin) return true
  res.status(403).json({ message: '요청 출처를 확인할 수 없습니다' })
  return false
}

export function createAuthentikRouter(config: AuthentikConfig | null) {
  const router = Router()
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  router.get('/session', (req, res) => {
    const token = config && readAuthCookie(req, config.sessionCookie)
    const authenticated = Boolean(config && token && getSessionOwner(config.issuer, token))
    const clerkUserId = config ? getAuth(req).userId : null
    const linked = Boolean(config && clerkUserId && hasLinkedAccount(config.issuer, clerkUserId))
    res.json({ authentikEnabled: Boolean(config), authenticated, linked })
  })
  if (!config) return router

  router.get('/authentik/login', async (_req, res) => {
    try {
      res.redirect(await startFlow(res, config, null))
    } catch {
      redirectWithError(res, config, 'login')
    }
  })

  router.post('/authentik/link', async (req, res) => {
    if (!sameOrigin(req, res, config)) return
    const userId = getAuth(req).userId
    if (!req.get('Authorization')?.startsWith('Bearer ') || !userId) {
      res.status(401).json({ message: '기존 계정으로 로그인한 뒤 연결해 주세요' })
      return
    }
    try {
      res.json({ authorizationUrl: await startFlow(res, config, userId) })
    } catch {
      res.status(503).json({ message: 'Authentik에 연결할 수 없습니다' })
    }
  })

  router.get('/authentik/callback', async (req, res) => {
    const callback = new URL(config.redirectUri)
    callback.search = new URL(req.originalUrl, config.redirectUri.origin).search
    const state = callback.searchParams.get('state')
    if (!state || state !== readAuthCookie(req, config.flowCookie)) {
      redirectWithError(res, config, 'login')
      return
    }
    res.clearCookie(config.flowCookie, config.cookie)
    const flow = takeFlow(state)
    if (!flow) {
      redirectWithError(res, config, 'login')
      return
    }

    const linking = Boolean(flow.clerkUserId)
    try {
      const tokens = await oidc.authorizationCodeGrant(await config.getClient(), callback, {
        expectedState: state,
        expectedNonce: flow.nonce,
        pkceCodeVerifier: flow.verifier,
      })
      const subject = tokens.claims()?.sub
      if (!subject) {
        redirectWithError(res, config, 'login', linking)
        return
      }
      if (flow.clerkUserId && !linkIdentity(config.issuer, subject, flow.clerkUserId)) {
        redirectWithError(res, config, 'link-conflict', true)
        return
      }

      const userId = findOwner(config.issuer, subject)
      if (!userId) {
        redirectWithError(res, config, 'link-required')
        return
      }

      const previousToken = readAuthCookie(req, config.sessionCookie)
      if (previousToken) revokeSession(previousToken)
      res.cookie(config.sessionCookie, issueSession(userId), { ...config.cookie, maxAge: sessionDuration })
      res.redirect(new URL('/', config.redirectUri.origin).href)
    } catch {
      redirectWithError(res, config, 'login', linking)
    }
  })

  router.post('/authentik/logout', (req, res) => {
    if (!sameOrigin(req, res, config)) return
    const token = readAuthCookie(req, config.sessionCookie)
    if (token) revokeSession(token)
    res.clearCookie(config.sessionCookie, config.cookie)
    res.sendStatus(204)
  })

  return router
}
