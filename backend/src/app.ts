import express from 'express'
import cors from 'cors'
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

  const allowedOrigins = [authentik.redirectUri.origin, process.env.FRONTEND_URL].filter(
    (origin): origin is string => Boolean(origin),
  )
  app.use(cors({ origin: allowedOrigins, credentials: true }))
  app.use(express.json())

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
