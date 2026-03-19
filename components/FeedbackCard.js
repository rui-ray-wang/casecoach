/**
 * components/FeedbackCard.js
 *
 * Displays the coaching report after the debate.
 *
 * Sections:
 *   1. Score + Reasoning Diagnosis
 *   2. Missed Points  — each teaching note point the student skipped,
 *                       paired with an elite-level argument example
 *   3. Thinking Framework
 *   4. Next-Time Improvements
 *
 * Props:
 *   feedback   — JSON from /api/feedback
 *   userName   — string
 *   userChoice — 'A' or 'B'
 */

// Maps the category code to a readable label and color
const CATEGORY_META = {
  strength_unused:          { label: 'Argument you could have made',     color: '#2563eb' },
  weakness_ignored:         { label: 'Weakness you should have acknowledged', color: '#d97706' },
  counterargument_avoided:  { label: 'Counterargument you needed to address', color: '#dc2626' },
}

export default function FeedbackCard({ feedback, userName, userChoice }) {
  if (!feedback) return null

  const {
    score,
    reasoning_diagnosis,
    missed_points = [],
    thinking_framework,
    next_time_improvement = [],
  } = feedback

  const scoreColor = score >= 8 ? '#16a34a' : score >= 6 ? '#d97706' : '#dc2626'
  const scoreIcon  = score >= 8 ? '🏆' : score >= 6 ? '👍' : '📚'

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto', paddingBottom: '60px' }}>

      {/* ── HEADER: score ── */}
      <div style={{
        backgroundColor: '#fff',
        borderRadius: '16px',
        padding: '32px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
        textAlign: 'center',
        marginBottom: '12px',
      }}>
        <div style={{ fontSize: '40px', marginBottom: '8px' }}>{scoreIcon}</div>
        <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '4px' }}>
          Coaching Report — {userName}
        </h2>
        <p style={{ fontSize: '13px', color: '#888', marginBottom: '20px' }}>
          You defended Option {userChoice}
        </p>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '76px',
          height: '76px',
          borderRadius: '50%',
          border: `5px solid ${scoreColor}`,
          fontSize: '26px',
          fontWeight: '800',
          color: scoreColor,
          marginBottom: '6px',
        }}>
          {score}
        </div>
        <div style={{ fontSize: '12px', color: '#888' }}>out of 10</div>
      </div>

      {/* ── SECTION 1: REASONING DIAGNOSIS ── */}
      <Card number="01" title="Reasoning Diagnosis" subtitle="Where your logic broke down" accentColor="#dc2626">
        <p style={bodyText}>{reasoning_diagnosis}</p>
      </Card>

      {/* ── SECTION 2: MISSED POINTS with elite examples ── */}
      <Card
        number="02"
        title="What You Missed"
        subtitle={`${missed_points.length} key point${missed_points.length !== 1 ? 's' : ''} from the case — with example arguments`}
        accentColor="#1a1a1a"
      >
        {missed_points.length === 0 ? (
          <p style={{ ...bodyText, color: '#16a34a', fontWeight: '600' }}>
            You covered all the key points. Excellent case coverage.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {missed_points.map((item, i) => {
              const meta = CATEGORY_META[item.category] || CATEGORY_META['strength_unused']
              return (
                <div key={i} style={{
                  border: '1px solid #e5e5e5',
                  borderRadius: '10px',
                  overflow: 'hidden',
                }}>
                  {/* The teaching note point that was missed */}
                  <div style={{
                    padding: '10px 16px',
                    backgroundColor: '#f7f7f5',
                    borderBottom: '1px solid #e5e5e5',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                  }}>
                    <span style={{
                      fontSize: '10px',
                      fontWeight: '700',
                      color: meta.color,
                      backgroundColor: `${meta.color}15`,
                      padding: '2px 8px',
                      borderRadius: '20px',
                      whiteSpace: 'nowrap',
                      marginTop: '2px',
                      flexShrink: 0,
                    }}>
                      {meta.label}
                    </span>
                    <span style={{ fontSize: '13px', color: '#444', fontWeight: '500', lineHeight: '1.5' }}>
                      {item.teaching_note_point}
                    </span>
                  </div>

                  {/* Elite argument example */}
                  <div style={{ padding: '14px 16px' }}>
                    <div style={{
                      fontSize: '10px',
                      fontWeight: '700',
                      letterSpacing: '0.06em',
                      color: '#888',
                      textTransform: 'uppercase',
                      marginBottom: '8px',
                    }}>
                      How to argue this point
                    </div>
                    <p style={{
                      fontSize: '14px',
                      color: '#1a1a1a',
                      lineHeight: '1.7',
                      margin: 0,
                      fontStyle: 'italic',
                      borderLeft: `3px solid ${meta.color}`,
                      paddingLeft: '12px',
                    }}>
                      "{item.elite_argument}"
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* ── SECTION 3: THINKING FRAMEWORK ── */}
      <Card number="03" title="Thinking Framework" subtitle="A reusable tool for this type of case" accentColor="#7c3aed">
        {(() => {
          const colonIndex = (thinking_framework || '').indexOf(':')
          const name = colonIndex > -1 ? thinking_framework.slice(0, colonIndex).trim() : 'Framework'
          const body = colonIndex > -1 ? thinking_framework.slice(colonIndex + 1).trim() : thinking_framework
          return (
            <>
              <div style={{
                display: 'inline-block',
                backgroundColor: '#7c3aed',
                color: '#fff',
                fontSize: '11px',
                fontWeight: '700',
                padding: '3px 10px',
                borderRadius: '20px',
                letterSpacing: '0.05em',
                marginBottom: '10px',
              }}>
                {name.toUpperCase()}
              </div>
              <p style={bodyText}>{body}</p>
            </>
          )
        })()}
      </Card>

      {/* ── SECTION 4: NEXT-TIME IMPROVEMENTS ── */}
      <Card number="04" title="Next-Time Improvements" subtitle="Habits to build for your next case" accentColor="#16a34a">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {next_time_improvement.map((tip, i) => (
            <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div style={{
                minWidth: '24px',
                height: '24px',
                borderRadius: '50%',
                backgroundColor: '#16a34a',
                color: '#fff',
                fontSize: '11px',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: '1px',
                flexShrink: 0,
              }}>
                {i + 1}
              </div>
              <p style={{ ...bodyText, margin: 0 }}>{tip}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* ── RESTART ── */}
      <div style={{ textAlign: 'center', marginTop: '24px' }}>
        <a href="/" style={{
          display: 'inline-block',
          padding: '13px 32px',
          backgroundColor: '#1a1a1a',
          color: '#fff',
          borderRadius: '8px',
          textDecoration: 'none',
          fontWeight: '600',
          fontSize: '15px',
        }}>
          Practice Another Case
        </a>
      </div>
    </div>
  )
}

function Card({ number, title, subtitle, accentColor, children }) {
  return (
    <div style={{
      backgroundColor: '#fff',
      borderRadius: '12px',
      padding: '24px 28px',
      boxShadow: '0 1px 6px rgba(0,0,0,0.07)',
      marginBottom: '12px',
      borderTop: `3px solid ${accentColor}`,
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '16px' }}>
        <span style={{ fontSize: '11px', fontWeight: '700', color: accentColor, letterSpacing: '0.08em' }}>
          {number}
        </span>
        <div>
          <div style={{ fontSize: '15px', fontWeight: '700', color: '#1a1a1a' }}>{title}</div>
          <div style={{ fontSize: '12px', color: '#888', marginTop: '1px' }}>{subtitle}</div>
        </div>
      </div>
      {children}
    </div>
  )
}

const bodyText = {
  fontSize: '14px',
  color: '#333',
  lineHeight: '1.65',
  margin: 0,
}
