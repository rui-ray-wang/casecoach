/**
 * lib/sessions.js — In-memory session storage
 *
 * Stores all active conversations in the server's memory.
 * Sessions reset if the server restarts — fine for MVP.
 *
 * NEW fields added for case debate mode:
 *   caseId      — which case was selected
 *   caseData    — full case JSON including hidden teaching note
 *   userChoice  — 'A' or 'B' (set after the decision moment)
 *   phase       — 'intro' | 'debate' | 'coach'
 */

const sessions = {}

/**
 * Create a new session.
 * @param {string} sessionId
 * @param {string} userName
 * @param {string} caseId       - ID of the selected case
 * @param {object} caseData     - Full case JSON (includes teaching note)
 */
function createSession(sessionId, userName, caseId, caseData) {
  sessions[sessionId] = {
    userName,
    messages: [],
    turnCount: 0,
    isComplete: false,
    startedAt: new Date().toISOString(),

    // Case debate fields
    caseId,
    caseData,        // Full case object — never sent to the browser
    userChoice: null, // 'A' or 'B' — set when user picks their side
    phase: 'intro',  // Starts in intro, moves to debate after choice, then coach
  }
}

/**
 * Get a session by ID.
 * @param {string} sessionId
 * @returns {object|null}
 */
function getSession(sessionId) {
  return sessions[sessionId] || null
}

/**
 * Add a message to the conversation history.
 * @param {string} sessionId
 * @param {string} role - 'user' or 'assistant'
 * @param {string} content
 */
function addMessage(sessionId, role, content) {
  const session = sessions[sessionId]
  if (!session) return

  session.messages.push({ role, content })

  // Count a turn each time the user speaks
  if (role === 'user') {
    session.turnCount += 1
  }
}

/**
 * Record the user's choice (A or B) and advance to debate phase.
 * @param {string} sessionId
 * @param {string} choice - 'A' or 'B'
 */
function setUserChoice(sessionId, choice) {
  const session = sessions[sessionId]
  if (!session) return
  session.userChoice = choice
  session.phase = 'debate'
}

/**
 * Advance the session to coach phase (after enough debate turns).
 * @param {string} sessionId
 */
function setCoachPhase(sessionId) {
  const session = sessions[sessionId]
  if (!session) return
  session.phase = 'coach'
}

/**
 * Mark a session as complete (feedback generated).
 * @param {string} sessionId
 */
function completeSession(sessionId) {
  if (sessions[sessionId]) {
    sessions[sessionId].isComplete = true
  }
}

module.exports = {
  createSession,
  getSession,
  addMessage,
  setUserChoice,
  setCoachPhase,
  completeSession,
}
