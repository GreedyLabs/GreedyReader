import { Router, type Request, type Response } from 'express'
import * as oidc from 'openid-client'
import { type AuthentikConfig, readAuthCookie } from '../auth/authentik.js'
import {
  flowDuration, getOrCreateOwner, getSessionOwner, issueSession,
  revokeSession, saveFlow, sessionDuration, takeFlow,
} from '../auth/store.js'

function redirectWithError(res: Response, config: AuthentikConfig) {
  const redirect = new URL('/sign-in?authentik_error=login', config.redirectUri.origin)
  res.redirect(redirect.href)
}

async function startFlow(res: Response, config: AuthentikConfig) {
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
  })
  saveFlow(state, verifier, nonce)
  res.cookie(config.flowCookie, state, { ...config.cookie, maxAge: flowDuration })
  return authorization.href
}

function sameOrigin(req: Request, res: Response, config: AuthentikConfig) {
  if (req.get('Origin') === config.redirectUri.origin) return true
  res.status(403).json({ message: '요청 출처를 확인할 수 없습니다' })
  return false
}

export function createAuthentikRouter(config: AuthentikConfig) {
  const router = Router()
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  function sessionOwner(req: Request) {
    const token = readAuthCookie(req, config.sessionCookie)
    return token && getSessionOwner(config.issuer, token)
  }

  router.get('/session', (req, res) => {
    res.json({ authentikEnabled: true, authenticated: Boolean(sessionOwner(req)), linked: false })
  })

  router.get('/authentik/login', async (req, res) => {
    try {
      if (sessionOwner(req)) {
        res.redirect(new URL('/', config.redirectUri.origin).href)
        return
      }
      res.redirect(await startFlow(res, config))
    } catch {
      redirectWithError(res, config)
    }
  })

  router.get('/authentik/callback', async (req, res) => {
    const callback = new URL(config.redirectUri)
    callback.search = new URL(req.originalUrl, config.redirectUri.origin).search
    const state = callback.searchParams.get('state')
    if (!state || state !== readAuthCookie(req, config.flowCookie)) {
      redirectWithError(res, config)
      return
    }
    res.clearCookie(config.flowCookie, config.cookie)
    const flow = takeFlow(state)
    // An account-link request started before the transition must be restarted as a login.
    if (!flow || flow.legacyLinkUserId !== null) {
      redirectWithError(res, config)
      return
    }

    try {
      const tokens = await oidc.authorizationCodeGrant(await config.getClient(), callback, {
        expectedState: state,
        expectedNonce: flow.nonce,
        pkceCodeVerifier: flow.verifier,
      })
      const subject = tokens.claims()?.sub
      if (!subject) {
        redirectWithError(res, config)
        return
      }

      const userId = getOrCreateOwner(config.issuer, subject)
      const token = issueSession(userId)
      const previousToken = readAuthCookie(req, config.sessionCookie)
      if (previousToken) revokeSession(previousToken)
      res.cookie(config.sessionCookie, token, { ...config.cookie, maxAge: sessionDuration })
      res.redirect(new URL('/', config.redirectUri.origin).href)
    } catch {
      redirectWithError(res, config)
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
