/**
 * pages/index.js — Home page
 *
 * Step 1: User enters their name
 * Step 2: User picks a case from the dropdown
 * Step 3: Click Start → redirects to /chat
 */
import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'

export default function HomePage() {
  const [name, setName] = useState('')
  const [caseId, setCaseId] = useState('')
  const [cases, setCases] = useState([])
  const [loadingCases, setLoadingCases] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  // Load available cases from the server when the page mounts
  useEffect(() => {
    fetch('/api/cases')
      .then((r) => r.json())
      .then((data) => {
        setCases(data.cases || [])
        setLoadingCases(false)
      })
      .catch(() => {
        setCases([])
        setLoadingCases(false)
      })
  }, [])

  async function handleStart(e) {
    e.preventDefault()
    if (!name.trim() || !caseId) return

    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start', userName: name.trim(), caseId }),
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Something went wrong')

      router.push(`/chat?sessionId=${data.sessionId}`)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  const canStart = name.trim() && caseId && !loading

  return (
    <div className="page-center">
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        padding: '48px 40px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
        width: '100%',
        maxWidth: '460px',
        textAlign: 'center',
      }}>
        <div style={{ fontSize: '36px', marginBottom: '8px' }}>🎯</div>
        <h1 style={{ fontSize: '26px', fontWeight: '800', marginBottom: '8px' }}>CaseCoach</h1>
        <p style={{ color: '#555', fontSize: '15px', marginBottom: '36px' }}>
          Pick a case, defend your position,<br />get coached by AI.
        </p>

        <form onSubmit={handleStart}>
          {/* Name field */}
          <Field label="Your first name">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex"
              disabled={loading}
              autoFocus
              style={inputStyle}
              onFocus={(e) => e.target.style.borderColor = '#1a1a1a'}
              onBlur={(e) => e.target.style.borderColor = '#e5e5e5'}
            />
          </Field>

          {/* Case selector */}
          <Field label="Select a case">
            {loadingCases ? (
              <div style={{ padding: '12px', color: '#888', fontSize: '14px', textAlign: 'left' }}>
                Loading cases...
              </div>
            ) : cases.length === 0 ? (
              <div style={{
                padding: '12px 14px',
                backgroundColor: '#fff8f0',
                border: '2px solid #fed7aa',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#9a3412',
                textAlign: 'left',
                lineHeight: '1.5',
              }}>
                No cases found. Add a case by running:<br />
                <code style={{ fontFamily: 'monospace', fontWeight: '600' }}>
                  npm run process-case your-case-folder
                </code>
              </div>
            ) : (
              <select
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                disabled={loading}
                style={{ ...inputStyle, cursor: 'pointer', backgroundColor: '#fff' }}
                onFocus={(e) => e.target.style.borderColor = '#1a1a1a'}
                onBlur={(e) => e.target.style.borderColor = '#e5e5e5'}
              >
                <option value="">Choose a case...</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            )}
          </Field>

          {/* Show the decision moment as a preview once a case is selected */}
          {caseId && cases.find(c => c.id === caseId) && (
            <div style={{
              backgroundColor: '#f7f7f5',
              borderRadius: '8px',
              padding: '12px 14px',
              marginBottom: '20px',
              textAlign: 'left',
              fontSize: '13px',
              color: '#555',
              lineHeight: '1.5',
            }}>
              <span style={{ fontWeight: '600', color: '#1a1a1a' }}>The decision: </span>
              {cases.find(c => c.id === caseId).decision_moment}
            </div>
          )}

          {error && (
            <p style={{ color: '#dc2626', fontSize: '14px', marginBottom: '12px' }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={!canStart}
            style={{
              width: '100%',
              padding: '13px',
              backgroundColor: canStart ? '#1a1a1a' : '#ccc',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: '600',
              cursor: canStart ? 'pointer' : 'not-allowed',
              transition: 'background-color 0.2s',
            }}
          >
            {loading ? 'Starting...' : 'Enter the Case Room →'}
          </button>
        </form>

        <p style={{ marginTop: '24px', fontSize: '12px', color: '#999' }}>
          No sign-up needed · ~10 turns · Real coaching feedback
        </p>
      </div>
    </div>
  )
}

// Small wrapper for consistent form field layout
function Field({ label, children }) {
  return (
    <div style={{ marginBottom: '16px', textAlign: 'left' }}>
      <label style={{
        display: 'block',
        fontSize: '13px',
        fontWeight: '600',
        marginBottom: '6px',
        color: '#333',
      }}>
        {label}
      </label>
      {children}
    </div>
  )
}

const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  fontSize: '15px',
  border: '2px solid #e5e5e5',
  borderRadius: '8px',
  outline: 'none',
  fontFamily: 'inherit',
  transition: 'border-color 0.2s',
}
