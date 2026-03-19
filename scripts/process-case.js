/**
 * scripts/process-case.js
 *
 * Usage: npm run process-case <case-folder-name>
 * Example: npm run process-case netflix-streaming
 *
 * Reads:  cases/<name>/case.pdf  +  cases/<name>/teaching_note.pdf
 * Writes: cases/<name>/case.json  (ready for the app to use)
 *
 * Requirements: OPENAI_API_KEY must be set in .env.local
 */

const fs = require('fs')
const path = require('path')
const pdfParse = require('pdf-parse')
const OpenAI = require('openai').default

// ── Load .env.local manually (Next.js doesn't load it for plain Node scripts) ──
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env.local')
  if (!fs.existsSync(envPath)) {
    console.error('ERROR: .env.local file not found.')
    process.exit(1)
  }
  const lines = fs.readFileSync(envPath, 'utf-8').split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const [key, ...rest] = trimmed.split('=')
    process.env[key.trim()] = rest.join('=').trim()
  }
}

// ── Read a PDF and return its text content ──
async function readPdf(filePath) {
  const buffer = fs.readFileSync(filePath)
  const data = await pdfParse(buffer)
  return data.text
}

// ── Main ──
async function main() {
  loadEnv()

  // Get the case folder name from command line argument
  const caseName = process.argv[2]
  if (!caseName) {
    console.error('ERROR: Please provide a case folder name.')
    console.error('Usage: npm run process-case <folder-name>')
    console.error('Example: npm run process-case netflix-streaming')
    process.exit(1)
  }

  const caseDir = path.join(__dirname, '..', 'cases', caseName)

  // Check the folder exists
  if (!fs.existsSync(caseDir)) {
    console.error(`ERROR: Folder not found: cases/${caseName}`)
    console.error('Please create the folder and add case.pdf + teaching_note.pdf inside it.')
    process.exit(1)
  }

  const casePdfPath = path.join(caseDir, 'case.pdf')
  const teachingNotePdfPath = path.join(caseDir, 'teaching_note.pdf')

  // Check both PDFs exist
  if (!fs.existsSync(casePdfPath)) {
    console.error(`ERROR: Missing file: cases/${caseName}/case.pdf`)
    process.exit(1)
  }
  if (!fs.existsSync(teachingNotePdfPath)) {
    console.error(`ERROR: Missing file: cases/${caseName}/teaching_note.pdf`)
    process.exit(1)
  }

  console.log(`\n📄 Reading case PDF...`)
  const caseText = await readPdf(casePdfPath)

  console.log(`📄 Reading teaching note PDF...`)
  const teachingNoteText = await readPdf(teachingNotePdfPath)

  console.log(`🤖 Sending to AI for extraction...\n`)

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

  const prompt = `You are an expert MBA case study analyst.

I will give you:
1. A full HBS case study
2. The teaching note for that case

Your job is to extract a structured JSON object for use in a case discussion simulator.

Return ONLY valid JSON — no markdown, no explanation, nothing else.

The JSON must have exactly this structure:
{
  "id": "<slugified-case-name-lowercase-hyphens>",
  "title": "<full case title>",
  "context": "<3-5 sentence summary of the case situation, written for a student who hasn't read it. Include company name, industry, key facts, and the pressure or challenge they face.>",
  "decision_moment": "<one clear sentence framing the core decision the protagonist must make. Start with 'Should [protagonist/company]...'>",
  "option_A": "<one sentence describing the first strategic option, including its key logic>",
  "option_B": "<one sentence describing the second strategic option, including its key logic>",
  "teaching_note_summary": {
    "A_strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
    "A_weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"],
    "B_strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
    "B_weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"]
  }
}

Rules:
- The "context" must be self-contained. A student should understand the situation from it alone.
- "decision_moment" must be a single yes/no or A/B framing.
- "option_A" and "option_B" must be meaningfully different strategic paths.
- "teaching_note_summary" must come from the teaching note, not the case itself.
- The "id" must be lowercase with hyphens only (e.g. "netflix-streaming-strategy").

─────────────────────────────────────
CASE STUDY:
${caseText.slice(0, 12000)}

─────────────────────────────────────
TEACHING NOTE:
${teachingNoteText.slice(0, 8000)}
`

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',          // Use the strongest model for accurate extraction
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.2,         // Low temperature = more accurate, less creative
    max_tokens: 1500,
    response_format: { type: 'json_object' },
  })

  const raw = response.choices[0].message.content
  let caseJson

  try {
    caseJson = JSON.parse(raw)
  } catch (e) {
    console.error('ERROR: AI returned invalid JSON.')
    console.error('Raw output:', raw)
    process.exit(1)
  }

  // Save to case.json
  const outputPath = path.join(caseDir, 'case.json')
  fs.writeFileSync(outputPath, JSON.stringify(caseJson, null, 2), 'utf-8')

  // Print a preview
  console.log('✅ Case extracted successfully!\n')
  console.log(`Title:            ${caseJson.title}`)
  console.log(`Decision moment:  ${caseJson.decision_moment}`)
  console.log(`Option A:         ${caseJson.option_A}`)
  console.log(`Option B:         ${caseJson.option_B}`)
  console.log(`\nSaved to: cases/${caseName}/case.json`)
  console.log('\nOpen case.json to review and edit if needed.')
  console.log('Then restart the app — the case will appear automatically.\n')
}

main().catch((err) => {
  console.error('Unexpected error:', err.message)
  process.exit(1)
})
