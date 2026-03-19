/**
 * api/chat.js
 *
 * GET  /api/chat?sessionId=xxx         → load session state for the chat page
 * POST /api/chat { action: 'start' }   → create session, get AI case intro
 * POST /api/chat { action: 'message' } → send user message, get AI reply
 *
 * NOTE: All session functions are now async (backed by Redis).
 */

import OpenAI from 'openai'
import { v4 as uuidv4 } from 'uuid'
import { createSession, getSession, addMessage, setCoachPhase } from '../../lib/sessions'
import { buildDebatePrompt, buildCoachPrompt } from '../../lib/promptBuilder'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

// Switch from debate → coach after this many user turns
const TURNS_BEFORE_COACH = 2  // TODO: set back to 8 for production

export default async function handler(req, res) {

  // ── GET: load session for the chat page ──
  if (req.method === 'GET') {
    const { sessionId } = req.query
    const session = await getSession(sessionId)
    if (!session) return res.status(404).json({ error: 'Session not found' })

    return res.status(200).json({
      messages: session.messages,
      turnCount: session.turnCount,
      userName: session.userName,
      caseTitle: session.caseData?.title || '',
      decisionMoment: session.caseData?.decision_moment || '',
      optionA: session.caseData?.option_A || '',
      optionB: session.caseData?.option_B || '',
      userChoice: session.userChoice,
      phase: session.phase,
    })
  }

  // ── POST ──
  if (req.method === 'POST') {
    const { action } = req.body

    // ── Action: start a new session ──
    if (action === 'start') {
      const { userName, caseId } = req.body

      if (!userName || typeof userName !== 'string') {
        return res.status(400).json({ error: 'userName is required' })
      }
      if (!caseId) {
        return res.status(400).json({ error: 'caseId is required' })
      }

      const { loadCase } = require('../../lib/caseLoader')
      const caseData = loadCase(caseId)
      if (!caseData) {
        return res.status(404).json({ error: `Case "${caseId}" not found` })
      }

      const sessionId = uuidv4()
      await createSession(sessionId, userName, caseId, caseData)

      const introPrompt = `You are an MBA case discussion facilitator.

Introduce the following case to the student named ${userName}.

CASE: ${caseData.title}
CONTEXT: ${caseData.context}
THE DECISION: ${caseData.decision_moment}
OPTION A: ${caseData.option_A}
OPTION B: ${caseData.option_B}

Instructions:
- Greet ${userName} briefly (one sentence)
- Present the case context in 3-4 sentences — make it vivid and concrete
- End by clearly stating the decision they must make
- Do NOT reveal which option is better
- Do NOT ask any question yet — the student will choose via buttons`

      const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'system', content: introPrompt }],
        temperature: 0.6,
        max_tokens: 400,
      })

      const aiReply = response.choices[0].message.content
      await addMessage(sessionId, 'assistant', aiReply)

      return res.status(200).json({ sessionId })
    }

    // ── Action: user sends a debate message ──
    if (action === 'message') {
      const { sessionId, content } = req.body

      if (!sessionId || !content) {
        return res.status(400).json({ error: 'sessionId and content are required' })
      }

      const session = await getSession(sessionId)
      if (!session) return res.status(404).json({ error: 'Session not found' })

      // Record the user's message
      await addMessage(sessionId, 'user', content)

      // Re-fetch after mutation to get updated turnCount
      const sessionAfterAdd = await getSession(sessionId)

      // Determine phase and build the right system prompt
      let systemPrompt
      if (sessionAfterAdd.phase === 'coach') {
        systemPrompt = buildCoachPrompt(session.caseData, session.userChoice)
      } else {
        systemPrompt = buildDebatePrompt(session.caseData, session.userChoice)

        // Switch to coach if we've hit the turn limit
        if (sessionAfterAdd.turnCount >= TURNS_BEFORE_COACH) {
          await setCoachPhase(sessionId)
          systemPrompt = buildCoachPrompt(session.caseData, session.userChoice)
        }
      }

      // Build full conversation history for the AI
      const conversationHistory = [
        { role: 'system', content: systemPrompt },
        ...sessionAfterAdd.messages,
      ]

      const aiResponse = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: conversationHistory,
        temperature: 0.7,
        max_tokens: 400,
      })

      const aiReply = aiResponse.choices[0].message.content
      await addMessage(sessionId, 'assistant', aiReply)

      const finalSession = await getSession(sessionId)

      return res.status(200).json({
        reply: aiReply,
        turnCount: finalSession.turnCount,
        phase: finalSession.phase,
        readyForFeedback: finalSession.phase === 'coach' && finalSession.turnCount >= TURNS_BEFORE_COACH + 1,
      })
    }

    return res.status(400).json({ error: 'Unknown action' })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
