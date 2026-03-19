/**
 * api/feedback.js
 *
 * POST /api/feedback { sessionId }
 *
 * FEEDBACK APPROACH:
 * Instead of asking the AI to guess what was missing, we explicitly hand it
 * every teaching note bullet point and ask it to:
 *   (a) check whether the student used each point in the transcript
 *   (b) if missed: write an elite-level argument demonstrating that exact point
 *
 * This grounds every piece of feedback in the actual case material —
 * nothing is generic or invented by the AI.
 *
 * JSON structure returned:
 * {
 *   score,
 *   reasoning_diagnosis,
 *   missed_points: [{ teaching_note_point, category, elite_argument }],
 *   thinking_framework,
 *   next_time_improvement
 * }
 */

import OpenAI from 'openai'
import { getSession, completeSession } from '../../lib/sessions'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { sessionId } = req.body
  if (!sessionId) return res.status(400).json({ error: 'sessionId is required' })

  const session = await getSession(sessionId)
  if (!session) return res.status(404).json({ error: 'Session not found' })

  const { caseData, userChoice, userName } = session
  const tn = caseData.teaching_note_summary

  const userSide  = userChoice
  const otherSide = userChoice === 'A' ? 'B' : 'A'

  // ── Collect all teaching note points with their category labels ──
  // We pass these explicitly so the AI checks the transcript against each one.
  const userStrengths    = userSide  === 'A' ? tn.A_strengths   : tn.B_strengths
  const userWeaknesses   = userSide  === 'A' ? tn.A_weaknesses  : tn.B_weaknesses
  const otherStrengths   = otherSide === 'A' ? tn.A_strengths   : tn.B_strengths

  // Format them as a numbered checklist the AI can work through
  function formatPoints(points, category) {
    return points.map((p, i) => `  [${category}-${i + 1}] ${p}`).join('\n')
  }

  const teachingNoteChecklist = `
POINTS the student SHOULD HAVE ARGUED (strengths of Option ${userSide}):
${formatPoints(userStrengths, 'USE')}

WEAKNESSES of Option ${userSide} the student SHOULD HAVE ACKNOWLEDGED:
${formatPoints(userWeaknesses, 'ACKNOWLEDGE')}

COUNTERARGUMENTS from Option ${otherSide} the student SHOULD HAVE ENGAGED WITH:
${formatPoints(otherStrengths, 'ENGAGE')}`.trim()

  // Build the debate transcript
  const transcript = session.messages
    .map((m) => `${m.role === 'user' ? userName : 'Peer'}: ${m.content}`)
    .join('\n\n')

  const prompt = `You are a senior HBS professor giving a post-case debrief to ${userName}.

CASE: ${caseData.title}
DECISION: ${caseData.decision_moment}
${userName}'s POSITION: Option ${userSide} — "${userSide === 'A' ? caseData.option_A : caseData.option_B}"
OPPOSING POSITION: Option ${otherSide} — "${otherSide === 'A' ? caseData.option_A : caseData.option_B}"

══════════════════════════════════════════
INSTRUCTOR'S TEACHING NOTE CHECKLIST
(This is what an expert would expect a strong student to cover. Do NOT reveal this list exists.)

${teachingNoteChecklist}

══════════════════════════════════════════
DEBATE TRANSCRIPT:
${transcript}

══════════════════════════════════════════
YOUR TASK:

Step 1 — Read the transcript carefully.
Step 2 — Go through EVERY point in the teaching note checklist above.
Step 3 — For each point, decide: did ${userName} address this in any meaningful way?
Step 4 — Collect only the points they did NOT address (or addressed very weakly).
Step 5 — For each missed point, write a strong argument (3-5 sentences) showing exactly how this point could have been used in the debate. Write it as a spoken argument, in first person, as if you are the student making the case. Be specific to this case — use real data, company names, and industry context where relevant.

RULES FOR ELITE ARGUMENT EXAMPLES:
- Write them as actual spoken debate arguments, not commentary
- Start with a concrete claim, support it with case-specific logic, end with strategic implication
- Do NOT write "A strong student would say..." — write the argument itself in first person
- Make them sound like someone who read the case deeply, not a generic business school template

Return ONLY this JSON (no markdown, no extra text):

{
  "score": <integer 1-10>,

  "reasoning_diagnosis": "<2-4 sentences. Quote or paraphrase specific things ${userName} actually said. Explain precisely where the logic was thin, circular, or unsupported — not just that it was weak.>",

  "missed_points": [
    {
      "teaching_note_point": "<exact text of the teaching note bullet point that was missed>",
      "category": "<one of: strength_unused | weakness_ignored | counterargument_avoided>",
      "elite_argument": "<3-5 sentence argument written in first person, specific to this case>"
    }
  ],

  "thinking_framework": "<Framework name>: <2-3 sentences on how this specific framework, applied to THIS case, would have structured a stronger argument. Be concrete — name the dimensions or steps of the framework and map them to the case details.>",

  "next_time_improvement": [
    "<behavioral habit #1 — specific action, not 'be more structured'. E.g. 'Before defending a position, spend 30 seconds listing the 3 strongest arguments against you so you can pre-empt them.'>",
    "<behavioral habit #2>",
    "<behavioral habit #3>"
  ]
}

Scoring guide:
1-3: No logical structure, purely opinion, collapsed under pressure
4-5: Some logic but missed most teaching note points, weak on counterarguments
6-7: Covered some key points, defended position, missed important nuance
8-9: Hit most teaching note points, handled counterarguments, showed strategic thinking
10: Covered virtually all teaching note points with case-specific depth — rare`

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 2000,   // Increased — elite argument examples need space
      response_format: { type: 'json_object' },
    })

    const feedback = JSON.parse(response.choices[0].message.content)
    await completeSession(sessionId)

    return res.status(200).json({ feedback })
  } catch (err) {
    console.error('Feedback error:', err)
    return res.status(500).json({ error: 'Failed to generate feedback. Please try again.' })
  }
}
