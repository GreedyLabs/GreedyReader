import { type Request, type Response, type NextFunction } from 'express'
import { type AuthentikConfig, readAuthCookie } from '../auth/authentik.js'
import { getSessionOwner } from '../auth/store.js'

export function requireAuth(config: AuthentikConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store')
    const token = readAuthCookie(req, config.sessionCookie)
    const userId = token ? getSessionOwner(config.issuer, token) : undefined
    if (!userId) {
      res.status(401).json({ message: '인증이 필요합니다' })
      return
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)
        && req.get('Origin') !== config.redirectUri.origin) {
      res.status(403).json({ message: '요청 출처를 확인할 수 없습니다' })
      return
    }
    res.locals.readerUserId = userId
    next()
  }
}
