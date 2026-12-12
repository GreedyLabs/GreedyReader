import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt, lte } from 'drizzle-orm'
import { db } from '../db/index.js'
import { authentikFlows, authentikIdentities, authentikSessions } from '../db/schema.js'

export const flowDuration = 10 * 60 * 1000
export const sessionDuration = 24 * 60 * 60 * 1000

function hash(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function saveFlow(state: string, verifier: string, nonce: string, clerkUserId: string | null) {
  const now = Date.now()
  db.delete(authentikFlows).where(lte(authentikFlows.expiresAt, now)).run()
  db.insert(authentikFlows).values({ stateHash: hash(state), verifier, nonce, clerkUserId, expiresAt: now + flowDuration }).run()
}

export function takeFlow(state: string) {
  return db.delete(authentikFlows)
    .where(and(eq(authentikFlows.stateHash, hash(state)), gt(authentikFlows.expiresAt, Date.now())))
    .returning()
    .get()
}

export function findOwner(issuer: string, subject: string) {
  return db.select({ userId: authentikIdentities.userId }).from(authentikIdentities)
    .where(and(eq(authentikIdentities.issuer, issuer), eq(authentikIdentities.subject, subject)))
    .get()?.userId
}

export function hasLinkedAccount(issuer: string, userId: string) {
  return Boolean(db.select({ userId: authentikIdentities.userId }).from(authentikIdentities)
    .where(and(eq(authentikIdentities.issuer, issuer), eq(authentikIdentities.userId, userId)))
    .get())
}

export function linkIdentity(issuer: string, subject: string, clerkUserId: string) {
  db.insert(authentikIdentities).values({ issuer, subject, userId: clerkUserId }).onConflictDoNothing().run()
  return findOwner(issuer, subject) === clerkUserId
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
