/**
 * api/cases.js
 *
 * GET  /api/cases              → list all available cases (for the home page selector)
 * POST /api/cases { action: 'choose', sessionId, choice }
 *                              → record user's A/B choice, return AI's opening debate message
 */

import OpenAI from 'openai'
import { getSession, setUserChoice, addMessage } from '../../lib/sessions'
import { buildDebatePrompt } from '../../lib/promptBuilder'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

export default async function handler(req, res) {

  // ── GET: list all cases for the dropdown ──
  if (req.method === 'GET') {
    // We use require() here because caseLoader uses fs (Node only)
    const { listCases } = require('../../lib/caseLoader')
    const cases = listCases()
    return res.status(200).json({ cases })
  }

  // ── POST: user picks Option A or B ──
  if (req.method === 'POST') {
    const { action, sessionId, choice } = req.body

    if (action === 'choose') {
      if (!sessionId || !choice || !['A', 'B'].includes(choice)) {
        return res.status(400).json({ error: 'sessionId and choice (A or B) are required' })
      }

      const session = await getSession(sessionId)
      if (!session) {
        return res.status(404).json({ error: 'Session not found' })
      }

      // Save the choice and advance phase to 'debate'
      await setUserChoice(sessionId, choice)

      // Build the adversarial system prompt using the case data + chosen side
      const systemPrompt = buildDebatePrompt(session.caseData, choice)

      // Ask AI to open the debate — it now defends the OPPOSITE side
      const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `${session.userName} has chosen Option ${choice}. Open the debate by briefly acknowledging their choice, then immediately challenge it with your strongest counterargument. Ask ONE pointed question at the end.`,
          },
        ],
        temperature: 0.7,
        max_tokens: 350,
      })

      const aiReply = response.choices[0].message.content
      await addMessage(sessionId, 'assistant', aiReply)

      return res.status(200).json({ reply: aiReply })
    }

    return res.status(400).json({ error: 'Unknown action' })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
