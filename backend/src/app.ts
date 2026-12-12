import express from 'express'
import cors from 'cors'
import { clerkMiddleware } from '@clerk/express'
import { requireAuth } from './middleware/auth.js'
import { healthRouter } from './routes/health.js'
import { booksRouter } from './routes/books.js'
import { memosRouter } from './routes/memos.js'
import { searchRouter } from './routes/search.js'
import { aiRouter } from './routes/ai.js'
import { readAuthentikConfig } from './auth/authentik.js'
import { createAuthentikRouter } from './routes/authentik.js'

export function createApp() {
  const app = express()
  const authentik = readAuthentikConfig()
  const authorize = requireAuth(authentik)

  // 개발 중 Vite가 다른 포트를 쓸 수 있어서 localhost는 모두 허용 (기본 3002)
  const configuredOrigins = [process.env.FRONTEND_URL, authentik?.redirectUri.origin].filter(
    (origin): origin is string => Boolean(origin),
  )
  const allowedOrigins = configuredOrigins.length ? configuredOrigins : [/^http:\/\/localhost:\d+$/]
  app.use(cors({ origin: allowedOrigins, credentials: Boolean(authentik) }))
  app.use(express.json())

  // Clerk: 모든 요청에서 토큰을 파싱해 req.auth 에 붙여줌
  app.use(clerkMiddleware())

  app.use('/health', healthRouter)
  app.use('/api/auth', createAuthentikRouter(authentik))

  app.use('/api/v1/search', authorize, searchRouter)
  app.use('/api/v1/books', authorize, booksRouter)
  app.use('/api/v1/books/:bookId/memos', authorize, memosRouter)
  app.use('/api/v1/ai', authorize, aiRouter)

  app.use((_req, res) => {
    res.status(404).json({ message: '요청한 경로를 찾을 수 없습니다' })
  })

  return app
}
