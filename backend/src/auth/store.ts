import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { and, eq, gt, lte } from 'drizzle-orm'
import { db } from '../db/index.js'
import { authentikFlows, authentikIdentities, authentikSessions } from '../db/schema.js'

export const flowDuration = 10 * 60 * 1000
export const sessionDuration = 24 * 60 * 60 * 1000

function hash(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function saveFlow(state: string, verifier: string, nonce: string) {
  const now = Date.now()
  db.delete(authentikFlows).where(lte(authentikFlows.expiresAt, now)).run()
  db.insert(authentikFlows).values({ stateHash: hash(state), verifier, nonce, expiresAt: now + flowDuration }).run()
}

export function takeFlow(state: string) {
  return db.delete(authentikFlows)
    .where(and(eq(authentikFlows.stateHash, hash(state)), gt(authentikFlows.expiresAt, Date.now())))
    .returning()
    .get()
}

function findOwner(issuer: string, subject: string) {
  return db.select({ userId: authentikIdentities.userId }).from(authentikIdentities)
    .where(and(eq(authentikIdentities.issuer, issuer), eq(authentikIdentities.subject, subject)))
    .get()?.userId
}

export function getOrCreateOwner(issuer: string, subject: string) {
  const existingOwner = findOwner(issuer, subject)
  if (existingOwner) return existingOwner

  db.insert(authentikIdentities)
    .values({ issuer, subject, userId: randomUUID() })
    .onConflictDoNothing({ target: [authentikIdentities.issuer, authentikIdentities.subject] })
    .run()
  const owner = findOwner(issuer, subject)
  if (!owner) throw new Error('Could not load the Authentik account owner')
  return owner
}

export function issueSession(userId: string) {
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  db.delete(authentikSessions).where(lte(authentikSessions.expiresAt, now)).run()
  db.insert(authentikSessions).values({ tokenHash: hash(token), userId, expiresAt: now + sessionDuration }).run()
  return token
}

export function getSessionOwner(issuer: string, token: string) {
  return db.select({ userId: authentikSessions.userId }).from(authentikSessions)
    .innerJoin(authentikIdentities, eq(authentikSessions.userId, authentikIdentities.userId))
    .where(and(eq(authentikSessions.tokenHash, hash(token)), gt(authentikSessions.expiresAt, Date.now()), eq(authentikIdentities.issuer, issuer)))
    .get()?.userId
}

export function revokeSession(token: string) {
  db.delete(authentikSessions).where(eq(authentikSessions.tokenHash, hash(token))).run()
}
