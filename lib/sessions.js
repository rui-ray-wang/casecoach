/**
 * lib/sessions.js — Redis-backed session storage
 *
 * Previously stored sessions in a plain JS object (lost on restart).
 * Now stores them in Upstash Redis so they survive deploys and restarts.
 *
 * Each session is stored as a JSON string under the key "session:<sessionId>".
 * Sessions automatically expire after 24 hours (TTL).
 *
 * All function signatures are identical to the old version —
 * no other file needs to change.
 */

import { Redis } from '@upstash/redis'

// Initialize Redis client using credentials from .env.local
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
})

// Sessions expire after 24 hours (in seconds)
const SESSION_TTL = 60 * 60 * 24

// Helper: Redis key for a session
function key(sessionId) {
  return `session:${sessionId}`
}

/**
 * Create a new session.
 * @param {string} sessionId
 * @param {string} userName
 * @param {string} caseId
 * @param {object} caseData - Full case JSON including teaching note
 */
export async function createSession(sessionId, userName, caseId, caseData) {
  const session = {
    userName,
    messages: [],
    turnCount: 0,
    isComplete: false,
    startedAt: new Date().toISOString(),
    caseId,
    caseData,        // Never sent to the browser
    userChoice: null,
    phase: 'intro',
  }
  await redis.set(key(sessionId), JSON.stringify(session), { ex: SESSION_TTL })
}

/**
 * Get a session by ID.
 * @param {string} sessionId
 * @returns {object|null}
 */
export async function getSession(sessionId) {
  const data = await redis.get(key(sessionId))
  if (!data) return null
  // Upstash may return already-parsed object or a string depending on client version
  return typeof data === 'string' ? JSON.parse(data) : data
}

/**
 * Save an updated session back to Redis.
 * Internal helper used by all mutation functions.
 */
async function saveSession(sessionId, session) {
  await redis.set(key(sessionId), JSON.stringify(session), { ex: SESSION_TTL })
}

/**
 * Add a message to the conversation history.
 * @param {string} sessionId
 * @param {string} role - 'user' or 'assistant'
 * @param {string} content
 */
export async function addMessage(sessionId, role, content) {
  const session = await getSession(sessionId)
  if (!session) return

  session.messages.push({ role, content })
  if (role === 'user') session.turnCount += 1

  await saveSession(sessionId, session)
}

/**
 * Record the user's choice (A or B) and advance to debate phase.
 * @param {string} sessionId
 * @param {string} choice - 'A' or 'B'
 */
export async function setUserChoice(sessionId, choice) {
  const session = await getSession(sessionId)
  if (!session) return
  session.userChoice = choice
  session.phase = 'debate'
  await saveSession(sessionId, session)
}

/**
 * Advance to coach phase.
 * @param {string} sessionId
 */
export async function setCoachPhase(sessionId) {
  const session = await getSession(sessionId)
  if (!session) return
  session.phase = 'coach'
  await saveSession(sessionId, session)
}

/**
 * Mark session as complete (feedback generated).
 * @param {string} sessionId
 */
export async function completeSession(sessionId) {
  const session = await getSession(sessionId)
  if (!session) return
  session.isComplete = true
  await saveSession(sessionId, session)
}
