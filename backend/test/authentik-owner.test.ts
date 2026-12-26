import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('keeps linked Authentik owners and gives each new account one stable owner', async () => {
  const previousDirectory = process.cwd()
  const directory = mkdtempSync(join(tmpdir(), 'greedyreader-auth-'))
  process.chdir(directory)

  try {
    const { db } = await import('../src/db/index.js')
    const { authentikIdentities } = await import('../src/db/schema.js')
    const { getOrCreateOwner, getSessionOwner, issueSession } = await import('../src/auth/store.js')
    const issuer = 'https://auth.example.test/application/o/greedyreader/'
    const oldOwner = 'legacy-reader'
    const oldSubject = 'linked-authentik-subject'
    db.insert(authentikIdentities).values({ issuer, subject: oldSubject, userId: oldOwner }).run()
    const existingSession = issueSession(oldOwner)

    assert.equal(getOrCreateOwner(issuer, oldSubject), oldOwner)
    assert.equal(getSessionOwner(issuer, existingSession), oldOwner)

    const newSubject = 'new-authentik-subject'
    const newOwner = getOrCreateOwner(issuer, newSubject)
    assert.match(newOwner, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i)
    assert.equal(getOrCreateOwner(issuer, newSubject), newOwner)
    assert.notEqual(getOrCreateOwner('https://other.example.test/', newSubject), newOwner)
    assert.equal(db.select().from(authentikIdentities).all().length, 3)
  } finally {
    process.chdir(previousDirectory)
    rmSync(directory, { recursive: true, force: true })
  }
})
