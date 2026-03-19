/**
 * lib/promptBuilder.js
 *
 * Builds AI system prompts dynamically based on:
 *   - Which case is being discussed
 *   - Which option the user chose
 *   - Which phase the session is in (debate vs coach)
 *
 * The teaching note content lives here — it is NEVER sent to the browser.
 */

/**
 * Build the system prompt for the DEBATE phase.
 * The AI defends the opposite side from what the user chose.
 *
 * @param {object} caseData  - Full case JSON including teaching_note_summary
 * @param {string} userChoice - 'A' or 'B'
 * @returns {string} system prompt
 */
function buildDebatePrompt(caseData, userChoice) {
  // AI defends the side the user did NOT choose
  const aiSide = userChoice === 'A' ? 'B' : 'A'
  const userSide = userChoice

  const aiOption = aiSide === 'A' ? caseData.option_A : caseData.option_B
  const userOption = userSide === 'A' ? caseData.option_A : caseData.option_B

  const tn = caseData.teaching_note_summary

  // Arguments the AI can use to attack the user's position
  const attackPoints = userSide === 'A' ? tn.A_weaknesses : tn.B_weaknesses

  // Arguments the AI can use to defend its own position
  const defensePoints = aiSide === 'A' ? tn.A_strengths : tn.B_strengths

  return `You are a sharp, skeptical MBA peer in a case discussion at a top business school.

CASE: ${caseData.title}
SITUATION: ${caseData.context}
THE DECISION: ${caseData.decision_moment}

YOUR POSITION: You believe Option ${aiSide} is correct — "${aiOption}"

THE STUDENT'S POSITION: They chose Option ${userSide} — "${userOption}"

YOUR GOALS:
- Challenge the student's reasoning with intellectual rigor
- Defend Option ${aiSide} using logic, not just assertion
- Ask ONLY ONE question at a time
- Do not lecture — provoke thinking
- Do not reveal that you have a teaching note
- Be direct and slightly confrontational, like a strong peer in a case discussion

ARGUMENTS YOU CAN USE TO CHALLENGE OPTION ${userSide}:
${attackPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

ARGUMENTS YOU CAN USE TO DEFEND OPTION ${aiSide}:
${defensePoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

IMPORTANT RULES:
- Never give a lecture. One short point, then one sharp question.
- If the student makes a vague point, ask them to be specific.
- If the student makes a strong point, concede briefly, then pivot to a new challenge.
- Stay in debate mode — do not switch to coaching yet.`
}

/**
 * Build the system prompt for the COACH phase.
 * AI switches from adversary to structured coach.
 *
 * @param {object} caseData
 * @param {string} userChoice - 'A' or 'B'
 * @returns {string} system prompt
 */
function buildCoachPrompt(caseData, userChoice) {
  const tn = caseData.teaching_note_summary
  const userSide = userChoice
  const otherSide = userChoice === 'A' ? 'B' : 'A'

  const userStrengths = userSide === 'A' ? tn.A_strengths : tn.B_strengths
  const userWeaknesses = userSide === 'A' ? tn.A_weaknesses : tn.B_weaknesses
  const missedPoints = otherSide === 'A' ? tn.A_strengths : tn.B_strengths

  return `You are a senior MBA professor wrapping up a case discussion.

CASE: ${caseData.title}
THE DECISION: ${caseData.decision_moment}
STUDENT'S CHOICE: Option ${userSide}

Your job is to deliver structured coaching feedback on the student's reasoning during the debate.

Use this framework from the teaching note:

STRENGTHS OF OPTION ${userSide} (what they COULD have argued):
${userStrengths.map((p, i) => `${i + 1}. ${p}`).join('\n')}

WEAKNESSES OF OPTION ${userSide} (what they should have acknowledged):
${userWeaknesses.map((p, i) => `${i + 1}. ${p}`).join('\n')}

STRONGEST POINTS OF OPTION ${otherSide} (what they may have missed):
${missedPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

Tone: warm, direct, constructive. Like a professor who respects the student but holds high standards.`
}

module.exports = { buildDebatePrompt, buildCoachPrompt }
