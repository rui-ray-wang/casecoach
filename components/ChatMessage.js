/**
 * ChatMessage.js — Renders a single message bubble in the chat
 *
 * Props:
 *   role: 'user' or 'assistant'
 *   content: the text of the message
 */

export default function ChatMessage({ role, content }) {
  const isUser = role === 'user'

  return (
    <div style={{
      display: 'flex',
      justifyContent: isUser ? 'flex-end' : 'flex-start',
      marginBottom: '16px',
    }}>
      <div style={{
        maxWidth: '72%',
        padding: '12px 16px',
        borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
        backgroundColor: isUser ? '#1a1a1a' : '#ffffff',
        color: isUser ? '#ffffff' : '#1a1a1a',
        boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
        fontSize: '15px',
        lineHeight: '1.5',
        whiteSpace: 'pre-wrap', // Preserves line breaks from AI response
      }}>
        {/* Small label showing who is speaking */}
        <div style={{
          fontSize: '11px',
          fontWeight: '600',
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          opacity: 0.5,
          marginBottom: '4px',
        }}>
          {isUser ? 'You' : 'Interviewer'}
        </div>
        {content}
      </div>
    </div>
  )
}
