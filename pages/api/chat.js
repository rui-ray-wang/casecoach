/**
 * api/chat.js
 *
 * GET  /api/chat?sessionId=xxx
 *   → load session state for the chat page
 *
 * POST /api/chat { action: 'start', userName, caseId }
 *   → create session, return AI's case introduction message
 *
 * POST /api/chat { action: 'message', sessionId, content }
 *   → send user message, get AI reply, advance phase when ready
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
    const session = getSession(sessionId)
    if (!session) return res.status(404).json({ error: 'Session not found' })

    return res.status(200).json({
      messages: session.messages,
      turnCount: session.turnCount,
      userName: session.userName,
      // Send safe case info to the UI (NO teaching note)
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

      // Load the full case data (includes teaching note — stays on server)
      const { loadCase } = require('../../lib/caseLoader')
      const caseData = loadCase(caseId)
      if (!caseData) {
        return res.status(404).json({ error: `Case "${caseId}" not found` })
      }

      const sessionId = uuidv4()
      createSession(sessionId, userName, caseId, caseData)

      // AI introduces the case — no debate yet, just context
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
      addMessage(sessionId, 'assistant', aiReply)

      return res.status(200).json({ sessionId })
    }

    // ── Action: user sends a debate message ──
    if (action === 'message') {
      const { sessionId, content } = req.body

      if (!sessionId || !content) {
        return res.status(400).json({ error: 'sessionId and content are required' })
      }

      const session = getSession(sessionId)
      if (!session) return res.status(404).json({ error: 'Session not found' })

      // Record the user's message
      addMessage(sessionId, 'user', content)

      // Determine which system prompt to use based on current phase
      let systemPrompt
      if (session.phase === 'coach') {
        systemPrompt = buildCoachPrompt(session.caseData, session.userChoice)
      } else {
        // Still in debate phase
        systemPrompt = buildDebatePrompt(session.caseData, session.userChoice)

        // Check if it's time to switch to coach mode
        const updatedSession = getSession(sessionId)
        if (updatedSession.turnCount >= TURNS_BEFORE_COACH) {
          setCoachPhase(sessionId)
          systemPrompt = buildCoachPrompt(session.caseData, session.userChoice)
        }
      }

      // Build the full conversation for the AI
      const conversationHistory = [
        { role: 'system', content: systemPrompt },
        ...getSession(sessionId).messages,
      ]

      const aiResponse = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: conversationHistory,
        temperature: 0.7,
        max_tokens: 400,
      })

      const aiReply = aiResponse.choices[0].message.content
      addMessage(sessionId, 'assistant', aiReply)

      const finalSession = getSession(sessionId)

      return res.status(200).json({
        reply: aiReply,
        turnCount: finalSession.turnCount,
        phase: finalSession.phase,
        // Tell the UI to show the feedback button once in coach phase
        readyForFeedback: finalSession.phase === 'coach' && finalSession.turnCount >= TURNS_BEFORE_COACH + 1,
      })
    }

    return res.status(400).json({ error: 'Unknown action' })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
