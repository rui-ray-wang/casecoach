/**
 * pages/chat.js — Main chat interface
 *
 * Phases:
 *   'intro'  → AI presents case, user sees Option A / Option B buttons
 *   'debate' → AI challenges the user's position, turn by turn
 *   'coach'  → AI switches to coaching mode, feedback button appears
 *   feedback → FeedbackCard replaces the chat
 */
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/router'
import ChatMessage from '../components/ChatMessage'
import FeedbackCard from '../components/FeedbackCard'

export default function ChatPage() {
  const router = useRouter()
  const { sessionId } = router.query

  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [turnCount, setTurnCount] = useState(0)
  const [userName, setUserName] = useState('')
  const [phase, setPhase] = useState('intro')
  const [userChoice, setUserChoice] = useState(null)
  const [caseTitle, setCaseTitle] = useState('')
  const [optionA, setOptionA] = useState('')
  const [optionB, setOptionB] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [showFeedback, setShowFeedback] = useState(false)
  const [readyForFeedback, setReadyForFeedback] = useState(false)
  const [error, setError] = useState('')

  const bottomRef = useRef(null)

  // Auto-scroll on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, showFeedback, readyForFeedback])

  // Load session on mount
  useEffect(() => {
    if (!sessionId) return

    async function loadSession() {
      try {
        const res = await fetch(`/api/chat?sessionId=${sessionId}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error)

        setMessages(data.messages)
        setTurnCount(data.turnCount)
        setUserName(data.userName)
        setPhase(data.phase)
        setUserChoice(data.userChoice)
        setCaseTitle(data.caseTitle)
        setOptionA(data.optionA)
        setOptionB(data.optionB)
      } catch {
        setError('Could not load session. Please start again.')
      }
    }

    loadSession()
  }, [sessionId])

  // User picks Option A or B
  async function handleChoose(choice) {
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'choose', sessionId, choice }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setUserChoice(choice)
      setPhase('debate')
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // User sends a debate message
  async function handleSend(e) {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userMessage = input.trim()
    setInput('')
    setLoading(true)
    setError('')

    const newMessages = [...messages, { role: 'user', content: userMessage }]
    setMessages(newMessages)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'message', sessionId, content: userMessage }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setMessages([...newMessages, { role: 'assistant', content: data.reply }])
      setTurnCount(data.turnCount)
      setPhase(data.phase)
      setReadyForFeedback(data.readyForFeedback)
    } catch {
      setError('Failed to send. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Generate and show final feedback
  async function handleGetFeedback() {
    setLoading(true)
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      setFeedback(data.feedback)
      setShowFeedback(true)
    } catch {
      setError('Could not generate feedback. Try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Loading state ──
  if (!sessionId || (messages.length === 0 && !error)) {
    return <div className="page-center"><p style={{ color: '#888' }}>Loading...</p></div>
  }

  // ── Error state ──
  if (error && messages.length === 0) {
    return (
      <div className="page-center">
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#dc2626', marginBottom: '16px' }}>{error}</p>
          <a href="/" style={{ color: '#1a1a1a', fontWeight: '600' }}>← Start over</a>
        </div>
      </div>
    )
  }

  // ── Feedback view ──
  if (showFeedback && feedback) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#f7f7f5', padding: '40px 24px' }}>
        <FeedbackCard feedback={feedback} userName={userName} userChoice={userChoice} />
      </div>
    )
  }

  // ── Phase label for the top bar ──
  const phaseLabel = phase === 'intro' ? 'Case Introduction'
    : phase === 'debate' ? 'Debate Mode'
    : 'Coach Mode'

  const phaseColor = phase === 'intro' ? '#6b7280'
    : phase === 'debate' ? '#dc2626'
    : '#16a34a'

  // ── Main chat view ──
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      maxWidth: '720px',
      margin: '0 auto',
    }}>
      {/* Top bar */}
      <div style={{
        padding: '14px 24px',
        borderBottom: '1px solid #e5e5e5',
        backgroundColor: '#fff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexShrink: 0,
      }}>
        <div>
          <span style={{ fontWeight: '700', fontSize: '15px' }}>🎯 CaseCoach</span>
          {caseTitle && (
            <span style={{ color: '#888', fontSize: '12px', marginLeft: '10px' }}>
              {caseTitle}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Phase badge */}
          <span style={{
            fontSize: '11px',
            fontWeight: '600',
            color: phaseColor,
            backgroundColor: `${phaseColor}15`,
            padding: '3px 10px',
            borderRadius: '20px',
          }}>
            {phaseLabel}
          </span>
          {/* Turn counter (only in debate/coach) */}
          {phase !== 'intro' && (
            <span style={{
              fontSize: '11px',
              color: '#888',
              backgroundColor: '#f3f3f3',
              padding: '3px 10px',
              borderRadius: '20px',
            }}>
              Turn {turnCount}/10
            </span>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {messages.map((msg, i) => (
          <ChatMessage key={i} role={msg.role} content={msg.content} />
        ))}

        {/* ── DECISION MOMENT: Option A / B buttons (shown after intro) ── */}
        {phase === 'intro' && !loading && messages.length > 0 && (
          <div style={{
            margin: '8px 0 16px',
            padding: '20px',
            backgroundColor: '#f7f7f5',
            borderRadius: '12px',
            border: '1px solid #e5e5e5',
          }}>
            <p style={{
              fontSize: '12px',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: '#888',
              marginBottom: '14px',
            }}>
              Your decision
            </p>
            <div style={{ display: 'flex', gap: '12px', flexDirection: 'column' }}>
              <ChoiceButton
                label="Option A"
                description={optionA}
                onClick={() => handleChoose('A')}
                disabled={loading}
                color="#2563eb"
              />
              <ChoiceButton
                label="Option B"
                description={optionB}
                onClick={() => handleChoose('B')}
                disabled={loading}
                color="#7c3aed"
              />
            </div>
          </div>
        )}

        {/* ── COACH MODE banner ── */}
        {phase === 'coach' && !readyForFeedback && (
          <div style={{
            textAlign: 'center',
            padding: '12px',
            backgroundColor: '#f0fdf4',
            borderRadius: '8px',
            fontSize: '13px',
            color: '#16a34a',
            fontWeight: '600',
            margin: '8px 0',
          }}>
            The debate is wrapping up — your coach is reviewing your arguments.
          </div>
        )}

        {/* ── FEEDBACK button appears when ready ── */}
        {readyForFeedback && !showFeedback && (
          <div style={{ textAlign: 'center', margin: '16px 0' }}>
            <button
              onClick={handleGetFeedback}
              disabled={loading}
              style={{
                padding: '14px 32px',
                backgroundColor: '#16a34a',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                fontSize: '15px',
                fontWeight: '700',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(22,163,74,0.3)',
              }}
            >
              {loading ? 'Generating feedback...' : 'See My Coaching Report →'}
            </button>
          </div>
        )}

        {/* Typing indicator */}
        {loading && (
          <div style={{ paddingLeft: '4px', marginBottom: '8px' }}>
            <div style={{
              display: 'inline-block',
              padding: '10px 16px',
              backgroundColor: '#fff',
              borderRadius: '18px',
              boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            }}>
              <TypingDots />
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <p style={{ color: '#dc2626', fontSize: '14px', textAlign: 'center', marginTop: '8px' }}>
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar — hidden during intro phase and when showing feedback button */}
      {phase !== 'intro' && !readyForFeedback && (
        <div style={{
          borderTop: '1px solid #e5e5e5',
          backgroundColor: '#fff',
          padding: '16px 24px',
          flexShrink: 0,
        }}>
          {/* Show which side the user is on */}
          {userChoice && (
            <div style={{ fontSize: '11px', color: '#888', marginBottom: '8px' }}>
              You are defending <strong>Option {userChoice}</strong>
              {phase === 'coach' && ' · Coach mode active'}
            </div>
          )}
          <form onSubmit={handleSend} style={{ display: 'flex', gap: '10px' }}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={phase === 'coach' ? 'Respond to your coach...' : 'Defend your position...'}
              disabled={loading}
              rows={2}
              style={{
                flex: 1,
                padding: '10px 14px',
                fontSize: '15px',
                border: '2px solid #e5e5e5',
                borderRadius: '10px',
                resize: 'none',
                outline: 'none',
                fontFamily: 'inherit',
                lineHeight: '1.5',
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSend(e)
                }
              }}
              onFocus={(e) => e.target.style.borderColor = '#1a1a1a'}
              onBlur={(e) => e.target.style.borderColor = '#e5e5e5'}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              style={{
                padding: '10px 18px',
                backgroundColor: input.trim() && !loading ? '#1a1a1a' : '#ccc',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                fontWeight: '600',
                cursor: input.trim() && !loading ? 'pointer' : 'not-allowed',
                fontSize: '20px',
                alignSelf: 'flex-end',
              }}
            >
              ↑
            </button>
          </form>
          <p style={{ fontSize: '11px', color: '#bbb', marginTop: '6px' }}>
            Enter to send · Shift+Enter for new line
          </p>
        </div>
      )}
    </div>
  )
}

// Option A / B choice button
function ChoiceButton({ label, description, onClick, disabled, color }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '14px 16px',
        backgroundColor: '#fff',
        border: `2px solid ${color}`,
        borderRadius: '10px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        textAlign: 'left',
        transition: 'background-color 0.15s',
        opacity: disabled ? 0.6 : 1,
      }}
      onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.backgroundColor = `${color}08` }}
      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#fff' }}
    >
      <div style={{ fontSize: '11px', fontWeight: '700', color, marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </div>
      <div style={{ fontSize: '14px', color: '#1a1a1a', lineHeight: '1.4' }}>
        {description}
      </div>
    </button>
  )
}

// Animated typing dots
function TypingDots() {
  return (
    <span style={{ letterSpacing: '2px' }}>
      <style>{`
        @keyframes blink { 0%,100%{opacity:0.2} 50%{opacity:1} }
        .dot{animation:blink 1.2s infinite;display:inline-block}
        .dot:nth-child(2){animation-delay:0.2s}
        .dot:nth-child(3){animation-delay:0.4s}
      `}</style>
      <span className="dot">●</span><span className="dot">●</span><span className="dot">●</span>
    </span>
  )
}
