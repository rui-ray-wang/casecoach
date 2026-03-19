/**
 * lib/caseLoader.js
 *
 * Scans the /cases/ folder at runtime and returns all available cases.
 * Each case subfolder must contain a case.json file.
 *
 * This runs on the SERVER only (inside API routes), never in the browser.
 */

const fs = require('fs')
const path = require('path')

const CASES_DIR = path.join(process.cwd(), 'cases')

/**
 * Returns a list of all available cases (minimal info for the selector UI).
 * @returns {Array<{ id: string, title: string, decision_moment: string }>}
 */
function listCases() {
  if (!fs.existsSync(CASES_DIR)) return []

  const entries = fs.readdirSync(CASES_DIR, { withFileTypes: true })

  const cases = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue

    const jsonPath = path.join(CASES_DIR, entry.name, 'case.json')
    if (!fs.existsSync(jsonPath)) continue

    try {
      const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'))
      cases.push({
        id: data.id || entry.name,
        title: data.title,
        decision_moment: data.decision_moment,
      })
    } catch (e) {
      // Skip malformed JSON files silently
      console.warn(`Warning: could not parse ${jsonPath}`)
    }
  }

  return cases
}

/**
 * Load the full case data for a given case ID.
 * The full data includes the teaching_note_summary (hidden from the UI).
 * @param {string} caseId
 * @returns {object|null}
 */
function loadCase(caseId) {
  if (!fs.existsSync(CASES_DIR)) return null

  const entries = fs.readdirSync(CASES_DIR, { withFileTypes: true })

  for (const entry of entries) {
    if (!entry.isDirectory()) continue

    const jsonPath = path.join(CASES_DIR, entry.name, 'case.json')
    if (!fs.existsSync(jsonPath)) continue

    try {
      const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'))
      if ((data.id || entry.name) === caseId) {
        return data
      }
    } catch (e) {
      continue
    }
  }

  return null
}

module.exports = { listCases, loadCase }
