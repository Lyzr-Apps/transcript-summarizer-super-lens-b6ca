'use client'

import React, { useState, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { FiFileText, FiCheck, FiAlertTriangle, FiCopy, FiDownload, FiChevronDown, FiChevronRight, FiRefreshCw, FiLoader, FiClipboard, FiSend, FiCheckCircle, FiInfo, FiXCircle, FiMail, FiCalendar, FiUser, FiUsers, FiClock, FiTarget, FiFlag, FiMessageSquare } from 'react-icons/fi'

// --- Constants ---
const SUMMARY_AGENT_ID = '69a09577488a186a311cc2d0'
const VERIFICATION_AGENT_ID = '69a0958aac231956dceb6a44'

// --- TypeScript Interfaces ---
interface SummaryData {
  meeting_overview: string
  key_highlights: {
    decisions_made: string[]
    pain_points_objections: string[]
    deal_status: string[]
    competitive_mentions: string[]
    follow_up_questions: string[]
  }
  action_items: Array<{
    task: string
    owner: string
    deadline: string
  }>
}

interface VerificationData {
  is_verified: boolean
  confidence_score: number
  verification_message: string
  flagged_issues: Array<{
    category: string
    description: string
    suggestion: string
  }>
}

type AppState = 'initial' | 'generating' | 'summary_ready' | 'verifying' | 'verified' | 'issues_found' | 'revising' | 'error'

// --- Sample Data ---
const SAMPLE_TRANSCRIPT = `Meeting: Q4 Sales Pipeline Review
Date: February 25, 2026
Attendees: Sarah (VP Sales), Mike (Account Exec), Lisa (Customer Success), Tom (Product Manager)

Sarah: Good morning everyone. Let's review our Q4 pipeline. Mike, can you start with the Acme Corp deal?

Mike: Sure. Acme Corp is looking at our Enterprise plan. They're evaluating us against Competitor X. Their main concern is our integration capabilities with their legacy CRM system. I've scheduled a technical demo for next week.

Lisa: I spoke with their CS team last week. They mentioned that Competitor X offered a 20% discount if they sign before month-end. We need to be prepared to match or provide additional value.

Sarah: Good to know. Let's not get into a pricing war. Tom, can we offer them early access to the new API connector we're building?

Tom: Yes, the API connector is in beta. We could give them early access as part of a pilot program. That would differentiate us from Competitor X significantly.

Sarah: Perfect. Mike, include that in your proposal. Now, what about the Globex deal?

Mike: Globex is stuck. Their legal team has concerns about our data residency options. They need EU-based data storage, and we currently only offer US and APAC.

Tom: We're planning EU data centers for Q2 next year. I can provide a roadmap commitment letter.

Sarah: Let's do that. Lisa, can you set up a call with their legal team to walk them through our security certifications?

Lisa: I'll schedule that for Thursday. I also want to flag that our renewal rate dipped to 87% this month. We had three churns - two cited pricing and one cited missing features.

Sarah: That's concerning. Let's schedule a separate meeting to deep-dive on churn. For now, action items: Mike - send Acme Corp proposal with API connector pilot by Friday. Lisa - schedule Globex legal call for Thursday and prepare churn analysis by next Monday. Tom - draft the EU roadmap commitment letter by Wednesday.

Tom: Got it. One more thing - I heard Competitor Y just launched a similar feature to our analytics dashboard. We should keep an eye on that.

Sarah: Noted. Let's wrap up. Good meeting everyone.`

const SAMPLE_SUMMARY: SummaryData = {
  meeting_overview: "The Q4 Sales Pipeline Review meeting brought together key stakeholders to assess two major deals (Acme Corp and Globex) and address a concerning dip in customer renewal rates. The team identified competitive threats and developed strategic responses leveraging product differentiation rather than price matching.",
  key_highlights: {
    decisions_made: [
      "Offer Acme Corp early access to the beta API connector as a pilot program instead of matching Competitor X's pricing discount",
      "Provide Globex a roadmap commitment letter for EU data centers planned for Q2 next year",
      "Schedule a separate deep-dive meeting to analyze the churn rate decline to 87%"
    ],
    pain_points_objections: [
      "Acme Corp has concerns about integration capabilities with their legacy CRM system",
      "Globex's legal team has data residency concerns - they require EU-based storage which is not currently available",
      "Customer renewal rate dropped to 87% with three churns (two pricing-related, one feature-related)"
    ],
    deal_status: [
      "Acme Corp - Active: Evaluating Enterprise plan, technical demo scheduled for next week, proposal pending",
      "Globex - Stalled: Blocked by legal concerns around data residency requirements"
    ],
    competitive_mentions: [
      "Competitor X offered Acme Corp a 20% discount with month-end signing deadline",
      "Competitor Y launched a feature similar to the analytics dashboard"
    ],
    follow_up_questions: [
      "What is the timeline for the beta API connector to reach general availability?",
      "What specific EU data residency regulations does Globex need to comply with?",
      "What is the root cause analysis for the three churned accounts?"
    ]
  },
  action_items: [
    { task: "Send Acme Corp proposal including API connector pilot program details", owner: "Mike", deadline: "Friday" },
    { task: "Schedule call with Globex legal team for security certification walkthrough", owner: "Lisa", deadline: "Thursday" },
    { task: "Prepare customer churn analysis report", owner: "Lisa", deadline: "Next Monday" },
    { task: "Draft EU data center roadmap commitment letter for Globex", owner: "Tom", deadline: "Wednesday" }
  ]
}

const SAMPLE_VERIFICATION: VerificationData = {
  is_verified: true,
  confidence_score: 94,
  verification_message: "The summary accurately captures the key discussion points, decisions, and action items from the meeting transcript. All attributed statements match the original speakers.",
  flagged_issues: []
}

// --- Markdown Renderer ---
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// --- Collapsible Section Component ---
function CollapsibleSection({
  title,
  icon,
  items,
  defaultExpanded = true,
}: {
  title: string
  icon: React.ReactNode
  items: string[]
  defaultExpanded?: boolean
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const safeItems = Array.isArray(items) ? items : []

  if (safeItems.length === 0) return null

  return (
    <div className="border border-[hsl(214,32%,91%)] rounded-[0.875rem] overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 bg-[hsl(210,40%,96%)] hover:bg-[hsl(210,40%,92%)] transition-colors duration-200 text-left"
      >
        <div className="flex items-center gap-2">
          {icon}
          <span className="font-medium text-sm text-[hsl(222,47%,11%)] tracking-tight">{title}</span>
          <span className="text-xs text-[hsl(215,16%,47%)] bg-[hsl(210,40%,94%)] px-2 py-0.5 rounded-full">{safeItems.length}</span>
        </div>
        {expanded ? (
          <FiChevronDown className="w-4 h-4 text-[hsl(215,16%,47%)]" />
        ) : (
          <FiChevronRight className="w-4 h-4 text-[hsl(215,16%,47%)]" />
        )}
      </button>
      {expanded && (
        <div className="px-4 py-3 space-y-2 bg-white">
          {safeItems.map((item, idx) => (
            <div key={idx} className="flex items-start gap-2.5">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[hsl(222,47%,11%)] flex-shrink-0" />
              <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed">{item}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// --- Action Items Table ---
function ActionItemsSection({ items }: { items: Array<{ task: string; owner: string; deadline: string }> }) {
  const safeItems = Array.isArray(items) ? items : []

  if (safeItems.length === 0) return null

  return (
    <div className="border border-[hsl(214,32%,91%)] rounded-[0.875rem] overflow-hidden">
      <div className="px-4 py-3 bg-[hsl(210,40%,96%)]">
        <div className="flex items-center gap-2">
          <FiCheck className="w-4 h-4 text-[hsl(222,47%,11%)]" />
          <span className="font-medium text-sm text-[hsl(222,47%,11%)] tracking-tight">Action Items</span>
          <span className="text-xs text-[hsl(215,16%,47%)] bg-[hsl(210,40%,94%)] px-2 py-0.5 rounded-full">{safeItems.length}</span>
        </div>
      </div>
      <div className="divide-y divide-[hsl(214,32%,91%)]">
        {safeItems.map((item, idx) => (
          <div key={idx} className="px-4 py-3 bg-white flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed">{item?.task ?? 'No task specified'}</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[hsl(222,47%,11%)] text-[hsl(210,40%,98%)]">
                {item?.owner ?? 'Unassigned'}
              </span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[hsl(210,40%,92%)] text-[hsl(222,47%,11%)] border border-[hsl(214,32%,91%)]">
                {item?.deadline ?? 'No deadline'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// --- Verification Banner ---
function VerificationBanner({ data }: { data: VerificationData | null }) {
  if (!data) return null

  const isVerified = data?.is_verified ?? false
  const confidenceScore = data?.confidence_score ?? 0
  const message = data?.verification_message ?? ''
  const flaggedIssues = Array.isArray(data?.flagged_issues) ? data.flagged_issues : []

  if (isVerified && flaggedIssues.length === 0) {
    return (
      <div className="border border-emerald-200 bg-emerald-50 rounded-[0.875rem] p-4">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-emerald-100 rounded-full flex-shrink-0">
            <FiCheckCircle className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-semibold text-sm text-emerald-800 tracking-tight">Summary Verified</h4>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-200 text-emerald-800">
                {confidenceScore}% confidence
              </span>
            </div>
            {message && (
              <p className="mt-1.5 text-sm text-emerald-700 leading-relaxed">{message}</p>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="border border-amber-200 bg-amber-50 rounded-[0.875rem] p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-amber-100 rounded-full flex-shrink-0">
          <FiAlertTriangle className="w-5 h-5 text-amber-600" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold text-sm text-amber-800 tracking-tight">Issues Found</h4>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-200 text-amber-800">
              {confidenceScore}% confidence
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-200 text-amber-800">
              {flaggedIssues.length} {flaggedIssues.length === 1 ? 'issue' : 'issues'}
            </span>
          </div>
          {message && (
            <p className="mt-1.5 text-sm text-amber-700 leading-relaxed">{message}</p>
          )}
        </div>
      </div>
      {flaggedIssues.length > 0 && (
        <div className="space-y-2 ml-11">
          {flaggedIssues.map((issue, idx) => (
            <div key={idx} className="bg-white border border-amber-200 rounded-lg p-3 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                  {issue?.category ?? 'General'}
                </span>
              </div>
              <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed">{issue?.description ?? 'No description'}</p>
              {issue?.suggestion && (
                <div className="flex items-start gap-1.5">
                  <FiInfo className="w-3.5 h-3.5 text-[hsl(215,16%,47%)] mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-[hsl(215,16%,47%)] leading-relaxed">{issue.suggestion}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// --- Agent Status Card ---
function AgentStatusCard({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: SUMMARY_AGENT_ID, name: 'Summary Writer Agent', purpose: 'Generates structured meeting summaries from transcripts' },
    { id: VERIFICATION_AGENT_ID, name: 'Verification Agent', purpose: 'Verifies summary accuracy against the original transcript' },
  ]

  return (
    <div className="border border-[hsl(214,32%,91%)] rounded-[0.875rem] bg-[hsl(0,0%,98%)] p-4">
      <h4 className="text-xs font-medium text-[hsl(215,16%,47%)] uppercase tracking-wider mb-3">Agents</h4>
      <div className="space-y-2">
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2.5">
            <span
              className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-emerald-500 animate-pulse' : 'bg-[hsl(214,32%,91%)]'}`}
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[hsl(222,47%,11%)] truncate">{agent.name}</p>
              <p className="text-xs text-[hsl(215,16%,47%)] truncate">{agent.purpose}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// --- Skeleton Loader ---
function SummarySkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-4 bg-[hsl(210,40%,94%)] rounded w-3/4" />
      <div className="h-4 bg-[hsl(210,40%,94%)] rounded w-full" />
      <div className="h-4 bg-[hsl(210,40%,94%)] rounded w-5/6" />
      <div className="h-8 bg-transparent" />
      <div className="h-10 bg-[hsl(210,40%,94%)] rounded-[0.875rem] w-full" />
      <div className="h-4 bg-[hsl(210,40%,94%)] rounded w-2/3 ml-4" />
      <div className="h-4 bg-[hsl(210,40%,94%)] rounded w-3/4 ml-4" />
      <div className="h-8 bg-transparent" />
      <div className="h-10 bg-[hsl(210,40%,94%)] rounded-[0.875rem] w-full" />
      <div className="h-4 bg-[hsl(210,40%,94%)] rounded w-1/2 ml-4" />
      <div className="h-4 bg-[hsl(210,40%,94%)] rounded w-3/5 ml-4" />
      <div className="h-8 bg-transparent" />
      <div className="h-10 bg-[hsl(210,40%,94%)] rounded-[0.875rem] w-full" />
      <div className="space-y-2">
        <div className="h-12 bg-[hsl(210,40%,94%)] rounded-lg w-full" />
        <div className="h-12 bg-[hsl(210,40%,94%)] rounded-lg w-full" />
      </div>
    </div>
  )
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white text-[hsl(222,47%,11%)]">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-[hsl(215,16%,47%)] mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-[hsl(222,47%,11%)] text-[hsl(210,40%,98%)] rounded-[0.875rem] text-sm hover:opacity-90 transition-opacity"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Main Page Component ---
export default function Page() {
  // State
  const [transcript, setTranscript] = useState('')
  const [appState, setAppState] = useState<AppState>('initial')
  const [summaryData, setSummaryData] = useState<SummaryData | null>(null)
  const [verificationData, setVerificationData] = useState<VerificationData | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [useSampleData, setUseSampleData] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)

  // Derived
  const currentTranscript = useSampleData ? SAMPLE_TRANSCRIPT : transcript
  const currentSummary = useSampleData ? SAMPLE_SUMMARY : summaryData
  const currentVerification = useSampleData ? SAMPLE_VERIFICATION : verificationData
  const currentAppState = useSampleData ? (SAMPLE_VERIFICATION ? 'verified' : 'summary_ready') : appState

  // Handle sample data toggle
  const handleToggleSample = useCallback((checked: boolean) => {
    setUseSampleData(checked)
    if (checked) {
      setTranscript(SAMPLE_TRANSCRIPT)
    } else {
      setTranscript('')
      setSummaryData(null)
      setVerificationData(null)
      setAppState('initial')
      setErrorMessage('')
    }
  }, [])

  // Generate Summary
  const handleGenerateSummary = useCallback(async () => {
    const text = currentTranscript.trim()
    if (!text) return

    setAppState('generating')
    setErrorMessage('')
    setVerificationData(null)
    setActiveAgentId(SUMMARY_AGENT_ID)

    try {
      const result = await callAIAgent(
        `Please analyze the following meeting transcript and generate a structured summary with meeting overview, key highlights (decisions made, pain points/objections, deal status, competitive mentions, follow-up questions), and action items with owners and deadlines.\n\nTranscript:\n${text}`,
        SUMMARY_AGENT_ID
      )

      setActiveAgentId(null)

      if (result?.success) {
        const data = result?.response?.result as SummaryData | undefined
        if (data) {
          setSummaryData({
            meeting_overview: data?.meeting_overview ?? '',
            key_highlights: {
              decisions_made: Array.isArray(data?.key_highlights?.decisions_made) ? data.key_highlights.decisions_made : [],
              pain_points_objections: Array.isArray(data?.key_highlights?.pain_points_objections) ? data.key_highlights.pain_points_objections : [],
              deal_status: Array.isArray(data?.key_highlights?.deal_status) ? data.key_highlights.deal_status : [],
              competitive_mentions: Array.isArray(data?.key_highlights?.competitive_mentions) ? data.key_highlights.competitive_mentions : [],
              follow_up_questions: Array.isArray(data?.key_highlights?.follow_up_questions) ? data.key_highlights.follow_up_questions : [],
            },
            action_items: Array.isArray(data?.action_items) ? data.action_items : [],
          })
          setAppState('summary_ready')
        } else {
          setErrorMessage('Received an empty or invalid response from the summary agent.')
          setAppState('error')
        }
      } else {
        setErrorMessage(result?.error ?? 'Failed to generate summary. Please try again.')
        setAppState('error')
      }
    } catch (err) {
      setActiveAgentId(null)
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.')
      setAppState('error')
    }
  }, [currentTranscript])

  // Verify Summary
  const handleVerifySummary = useCallback(async () => {
    if (!summaryData) return

    setAppState('verifying')
    setErrorMessage('')
    setActiveAgentId(VERIFICATION_AGENT_ID)

    try {
      const message = `Original Transcript:\n${currentTranscript}\n\n---\n\nGenerated Summary:\n${JSON.stringify(summaryData, null, 2)}`
      const result = await callAIAgent(message, VERIFICATION_AGENT_ID)

      setActiveAgentId(null)

      if (result?.success) {
        const data = result?.response?.result as VerificationData | undefined
        if (data) {
          const parsed: VerificationData = {
            is_verified: data?.is_verified ?? false,
            confidence_score: typeof data?.confidence_score === 'number' ? data.confidence_score : 0,
            verification_message: data?.verification_message ?? '',
            flagged_issues: Array.isArray(data?.flagged_issues) ? data.flagged_issues : [],
          }
          setVerificationData(parsed)
          const hasIssues = Array.isArray(parsed.flagged_issues) && parsed.flagged_issues.length > 0
          setAppState(parsed.is_verified && !hasIssues ? 'verified' : 'issues_found')
        } else {
          setErrorMessage('Received an empty or invalid response from the verification agent.')
          setAppState('error')
        }
      } else {
        setErrorMessage(result?.error ?? 'Failed to verify summary. Please try again.')
        setAppState('error')
      }
    } catch (err) {
      setActiveAgentId(null)
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.')
      setAppState('error')
    }
  }, [summaryData, currentTranscript])

  // Revise Summary
  const handleReviseSummary = useCallback(async () => {
    if (!verificationData) return

    setAppState('revising')
    setErrorMessage('')
    setActiveAgentId(SUMMARY_AGENT_ID)

    try {
      const flaggedIssues = Array.isArray(verificationData?.flagged_issues) ? verificationData.flagged_issues : []
      const message = `Original Transcript:\n${currentTranscript}\n\n---\n\nThe previous summary had these issues that need to be fixed:\n${JSON.stringify(flaggedIssues, null, 2)}\n\nPlease generate a corrected summary addressing all flagged issues.`
      const result = await callAIAgent(message, SUMMARY_AGENT_ID)

      setActiveAgentId(null)

      if (result?.success) {
        const data = result?.response?.result as SummaryData | undefined
        if (data) {
          setSummaryData({
            meeting_overview: data?.meeting_overview ?? '',
            key_highlights: {
              decisions_made: Array.isArray(data?.key_highlights?.decisions_made) ? data.key_highlights.decisions_made : [],
              pain_points_objections: Array.isArray(data?.key_highlights?.pain_points_objections) ? data.key_highlights.pain_points_objections : [],
              deal_status: Array.isArray(data?.key_highlights?.deal_status) ? data.key_highlights.deal_status : [],
              competitive_mentions: Array.isArray(data?.key_highlights?.competitive_mentions) ? data.key_highlights.competitive_mentions : [],
              follow_up_questions: Array.isArray(data?.key_highlights?.follow_up_questions) ? data.key_highlights.follow_up_questions : [],
            },
            action_items: Array.isArray(data?.action_items) ? data.action_items : [],
          })
          setVerificationData(null)
          setAppState('summary_ready')
        } else {
          setErrorMessage('Received an empty or invalid response from the summary agent.')
          setAppState('error')
        }
      } else {
        setErrorMessage(result?.error ?? 'Failed to revise summary. Please try again.')
        setAppState('error')
      }
    } catch (err) {
      setActiveAgentId(null)
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.')
      setAppState('error')
    }
  }, [verificationData, currentTranscript])

  // Format summary as email-style text
  const formatSummaryText = useCallback((data: SummaryData | null): string => {
    if (!data) return ''
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

    let text = `Subject: Meeting Summary & Action Items\n`
    text += `From: Sales Director\n`
    text += `To: Team\n`
    text += `Date: ${today}\n`
    text += `${'─'.repeat(50)}\n\n`

    text += `Hi Team,\n\n`
    text += `Here is the structured recap from our recent meeting. Please review the highlights and action items below.\n\n`

    text += `OVERVIEW\n`
    text += `${'─'.repeat(30)}\n`
    text += (data?.meeting_overview ?? '') + '\n\n'

    const highlights = data?.key_highlights
    if (highlights) {
      text += `KEY HIGHLIGHTS\n`
      text += `${'─'.repeat(30)}\n\n`
      const sections = [
        { title: 'Decisions Made', items: highlights?.decisions_made },
        { title: 'Pain Points & Objections', items: highlights?.pain_points_objections },
        { title: 'Deal Status', items: highlights?.deal_status },
        { title: 'Competitive Mentions', items: highlights?.competitive_mentions },
        { title: 'Follow-up Questions', items: highlights?.follow_up_questions },
      ]
      for (const section of sections) {
        const items = Array.isArray(section.items) ? section.items : []
        if (items.length > 0) {
          text += `${section.title}:\n`
          items.forEach((item) => { text += `  - ${item}\n` })
          text += '\n'
        }
      }
    }

    const actionItems = Array.isArray(data?.action_items) ? data.action_items : []
    if (actionItems.length > 0) {
      text += `ACTION ITEMS\n`
      text += `${'─'.repeat(30)}\n`
      actionItems.forEach((item, idx) => {
        text += `${idx + 1}. ${item?.task ?? 'No task'}\n`
        text += `   Owner: ${item?.owner ?? 'Unassigned'}  |  Due: ${item?.deadline ?? 'TBD'}\n\n`
      })
    }

    text += `${'─'.repeat(50)}\n\n`
    text += `Please review and reach out with any questions or corrections.\n\n`
    text += `Best regards,\nSales Director\nGenerated by MeetingMind\n`

    return text
  }, [])

  // Copy to clipboard
  const handleCopy = useCallback(async () => {
    const data = useSampleData ? SAMPLE_SUMMARY : summaryData
    const text = formatSummaryText(data)
    if (!text) return
    const success = await copyToClipboard(text)
    if (success) {
      setCopySuccess(true)
      setTimeout(() => setCopySuccess(false), 2000)
    }
  }, [useSampleData, summaryData, formatSummaryText])

  // Download as text file
  const handleDownload = useCallback(() => {
    const data = useSampleData ? SAMPLE_SUMMARY : summaryData
    const text = formatSummaryText(data)
    if (!text) return
    const blob = new Blob([text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'meeting-summary.txt'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [useSampleData, summaryData, formatSummaryText])

  // Check which state to display
  const showSummary = currentAppState !== 'initial' && currentAppState !== 'generating' && currentAppState !== 'error'
  const showVerification = currentAppState === 'verified' || currentAppState === 'issues_found'
  const isLoading = currentAppState === 'generating' || currentAppState === 'verifying' || currentAppState === 'revising'

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-[hsl(210,20%,97%)] via-[hsl(220,25%,95%)] to-[hsl(230,15%,97%)] text-[hsl(222,47%,11%)] font-sans">
        {/* Header */}
        <header className="sticky top-0 z-50 backdrop-blur-[16px] bg-white/75 border-b border-[hsl(214,32%,91%)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[0.625rem] bg-[hsl(222,47%,11%)] flex items-center justify-center">
                <FiFileText className="w-5 h-5 text-[hsl(210,40%,98%)]" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight leading-tight">MeetingMind</h1>
                <p className="text-xs text-[hsl(215,16%,47%)] leading-tight hidden sm:block">Meeting Transcript Summarizer & Verifier</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span className="text-xs font-medium text-[hsl(215,16%,47%)]">Sample Data</span>
                <button
                  role="switch"
                  aria-checked={useSampleData}
                  onClick={() => handleToggleSample(!useSampleData)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[hsl(222,47%,11%)] focus:ring-offset-2 ${useSampleData ? 'bg-[hsl(222,47%,11%)]' : 'bg-[hsl(214,32%,91%)]'}`}
                >
                  <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform duration-200 shadow-sm ${useSampleData ? 'translate-x-[18px]' : 'translate-x-[3px]'}`} />
                </button>
              </label>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
            {/* Left Panel - Transcript Input */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white border border-[hsl(214,32%,91%)] rounded-[0.875rem] p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold tracking-tight text-[hsl(222,47%,11%)]">Meeting Transcript</h2>
                  <span className="text-xs text-[hsl(215,16%,47%)]">
                    {currentTranscript.length.toLocaleString()} chars
                  </span>
                </div>
                <textarea
                  value={currentTranscript}
                  onChange={(e) => {
                    setTranscript(e.target.value)
                    if (useSampleData) setUseSampleData(false)
                  }}
                  placeholder="Paste your meeting transcript here..."
                  className="w-full h-[calc(100vh-380px)] min-h-[300px] p-4 text-sm leading-relaxed bg-[hsl(0,0%,98%)] border border-[hsl(214,32%,91%)] rounded-lg resize-y focus:outline-none focus:ring-2 focus:ring-[hsl(222,47%,11%)] focus:border-transparent placeholder:text-[hsl(215,16%,47%)] text-[hsl(222,47%,11%)] font-sans"
                />
                <p className="mt-2 text-xs text-[hsl(215,16%,47%)] leading-relaxed">
                  Paste raw transcript. The agent will structure it into a professional summary with key highlights and action items.
                </p>
                <button
                  onClick={handleGenerateSummary}
                  disabled={!currentTranscript.trim() || isLoading}
                  className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[hsl(222,47%,11%)] text-[hsl(210,40%,98%)] rounded-[0.875rem] text-sm font-medium hover:opacity-90 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                >
                  {currentAppState === 'generating' ? (
                    <>
                      <FiLoader className="w-4 h-4 animate-spin" />
                      Generating Summary...
                    </>
                  ) : (
                    <>
                      <FiSend className="w-4 h-4" />
                      Generate Summary
                    </>
                  )}
                </button>
              </div>

              {/* Agent Status */}
              <AgentStatusCard activeAgentId={activeAgentId} />
            </div>

            {/* Right Panel - Summary & Verification */}
            <div className="lg:col-span-3 space-y-4">
              {/* Action Bar */}
              {(showSummary || useSampleData) && (
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {!useSampleData && currentAppState === 'summary_ready' && (
                      <button
                        onClick={handleVerifySummary}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[hsl(210,40%,96%)] text-[hsl(222,47%,11%)] border border-[hsl(214,32%,91%)] rounded-[0.875rem] text-sm font-medium hover:bg-[hsl(210,40%,92%)] transition-colors duration-200 disabled:opacity-40"
                      >
                        <FiCheck className="w-4 h-4" />
                        Verify Summary
                      </button>
                    )}
                    {!useSampleData && currentAppState === 'issues_found' && (
                      <button
                        onClick={handleReviseSummary}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-[0.875rem] text-sm font-medium hover:bg-amber-100 transition-colors duration-200 disabled:opacity-40"
                      >
                        <FiRefreshCw className="w-4 h-4" />
                        Revise Summary
                      </button>
                    )}
                    {currentAppState === 'verifying' && (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm text-[hsl(215,16%,47%)]">
                        <FiLoader className="w-4 h-4 animate-spin" />
                        Verifying accuracy...
                      </span>
                    )}
                    {currentAppState === 'revising' && (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm text-[hsl(215,16%,47%)]">
                        <FiLoader className="w-4 h-4 animate-spin" />
                        Revising summary...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-[hsl(215,16%,47%)] hover:text-[hsl(222,47%,11%)] hover:bg-[hsl(210,40%,96%)] rounded-lg text-sm transition-colors duration-200"
                      title="Copy to clipboard"
                    >
                      {copySuccess ? (
                        <>
                          <FiCheck className="w-4 h-4 text-emerald-600" />
                          <span className="text-xs text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <FiCopy className="w-4 h-4" />
                          <span className="text-xs hidden sm:inline">Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-[hsl(215,16%,47%)] hover:text-[hsl(222,47%,11%)] hover:bg-[hsl(210,40%,96%)] rounded-lg text-sm transition-colors duration-200"
                      title="Download as text"
                    >
                      <FiDownload className="w-4 h-4" />
                      <span className="text-xs hidden sm:inline">Download</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Verification Banner */}
              {(showVerification || useSampleData) && (
                <VerificationBanner data={currentVerification} />
              )}

              {/* Summary Content */}
              {currentAppState === 'initial' && !useSampleData && (
                <div className="bg-white border border-[hsl(214,32%,91%)] rounded-[0.875rem] shadow-sm min-h-[400px] flex flex-col items-center justify-center text-center overflow-hidden">
                  <div className="w-full bg-[hsl(222,47%,11%)] px-6 py-3">
                    <div className="flex items-center gap-2 justify-center">
                      <FiMail className="w-4 h-4 text-[hsl(210,40%,80%)]" />
                      <span className="text-xs font-medium text-[hsl(210,40%,80%)] uppercase tracking-wider">Meeting Recap</span>
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col items-center justify-center p-8">
                    <div className="w-16 h-16 rounded-full bg-[hsl(210,40%,96%)] flex items-center justify-center mb-4">
                      <FiSend className="w-7 h-7 text-[hsl(215,16%,47%)]" />
                    </div>
                    <h3 className="text-base font-semibold tracking-tight text-[hsl(222,47%,11%)] mb-1.5">Your email-style recap will appear here</h3>
                    <p className="text-sm text-[hsl(215,16%,47%)] max-w-sm leading-relaxed">
                      Paste a meeting transcript on the left and click "Generate Summary" to create a professional recap email. Toggle Sample Data for a preview.
                    </p>
                  </div>
                </div>
              )}

              {(currentAppState === 'generating' || currentAppState === 'revising') && !useSampleData && (
                <div className="bg-white border border-[hsl(214,32%,91%)] rounded-[0.875rem] p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-5">
                    <FiLoader className="w-4 h-4 animate-spin text-[hsl(222,47%,11%)]" />
                    <span className="text-sm font-medium text-[hsl(222,47%,11%)]">
                      {currentAppState === 'generating' ? 'Generating summary...' : 'Revising summary...'}
                    </span>
                  </div>
                  <SummarySkeleton />
                </div>
              )}

              {currentAppState === 'error' && !useSampleData && (
                <div className="bg-white border border-red-200 rounded-[0.875rem] p-6 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-red-50 rounded-full flex-shrink-0">
                      <FiXCircle className="w-5 h-5 text-red-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-sm text-red-800 mb-1">Error</h4>
                      <p className="text-sm text-red-700 leading-relaxed">{errorMessage || 'Something went wrong. Please try again.'}</p>
                      <button
                        onClick={handleGenerateSummary}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors"
                      >
                        <FiRefreshCw className="w-3.5 h-3.5" />
                        Retry
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {(showSummary || useSampleData) && currentSummary && (
                <div className="bg-white border border-[hsl(214,32%,91%)] rounded-[0.875rem] shadow-sm overflow-hidden">
                  {/* Email Header */}
                  <div className="bg-[hsl(222,47%,11%)] px-6 py-4">
                    <div className="flex items-center gap-2 mb-1">
                      <FiMail className="w-4 h-4 text-[hsl(210,40%,98%)]" />
                      <span className="text-xs font-medium text-[hsl(210,40%,80%)] uppercase tracking-wider">Meeting Recap</span>
                    </div>
                    <h2 className="text-lg font-semibold text-white tracking-tight leading-snug">
                      Meeting Summary & Action Items
                    </h2>
                  </div>

                  {/* Email Meta Bar */}
                  <div className="px-6 py-3 bg-[hsl(210,40%,96%)] border-b border-[hsl(214,32%,91%)]">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[hsl(215,16%,47%)]">
                      <div className="flex items-center gap-1.5">
                        <FiUser className="w-3.5 h-3.5" />
                        <span className="font-medium">From:</span>
                        <span className="text-[hsl(222,47%,11%)]">Sales Director</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <FiUsers className="w-3.5 h-3.5" />
                        <span className="font-medium">To:</span>
                        <span className="text-[hsl(222,47%,11%)]">Team</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <FiCalendar className="w-3.5 h-3.5" />
                        <span className="text-[hsl(222,47%,11%)]">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      </div>
                    </div>
                  </div>

                  {/* Email Body */}
                  <div className="px-6 py-5 space-y-6">
                    {/* Greeting & Overview */}
                    <div>
                      <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed mb-3">Hi Team,</p>
                      <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed mb-2">
                        Here is the structured recap from our recent meeting. Please review the highlights and action items below.
                      </p>
                      <div className="mt-4 p-4 bg-[hsl(210,40%,97%)] border-l-4 border-[hsl(222,47%,11%)] rounded-r-lg">
                        <h4 className="text-xs font-semibold text-[hsl(215,16%,47%)] uppercase tracking-wider mb-2">Overview</h4>
                        <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed">{currentSummary?.meeting_overview ?? ''}</p>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="border-t border-dashed border-[hsl(214,32%,91%)]" />

                    {/* Key Highlights as Email Sections */}
                    <div>
                      <h3 className="text-sm font-semibold text-[hsl(222,47%,11%)] tracking-tight mb-4 flex items-center gap-2">
                        <FiFlag className="w-4 h-4 text-[hsl(222,47%,11%)]" />
                        Key Highlights
                      </h3>
                      <div className="space-y-3">
                        <CollapsibleSection
                          title="Decisions Made"
                          icon={<FiCheckCircle className="w-4 h-4 text-emerald-600" />}
                          items={currentSummary?.key_highlights?.decisions_made ?? []}
                        />
                        <CollapsibleSection
                          title="Pain Points & Objections"
                          icon={<FiAlertTriangle className="w-4 h-4 text-amber-600" />}
                          items={currentSummary?.key_highlights?.pain_points_objections ?? []}
                        />
                        <CollapsibleSection
                          title="Deal Status"
                          icon={<FiTarget className="w-4 h-4 text-blue-600" />}
                          items={currentSummary?.key_highlights?.deal_status ?? []}
                        />
                        <CollapsibleSection
                          title="Competitive Mentions"
                          icon={<FiAlertTriangle className="w-4 h-4 text-red-500" />}
                          items={currentSummary?.key_highlights?.competitive_mentions ?? []}
                        />
                        <CollapsibleSection
                          title="Follow-up Questions"
                          icon={<FiMessageSquare className="w-4 h-4 text-[hsl(215,16%,47%)]" />}
                          items={currentSummary?.key_highlights?.follow_up_questions ?? []}
                        />
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="border-t border-dashed border-[hsl(214,32%,91%)]" />

                    {/* Action Items as Email Table */}
                    <div>
                      <h3 className="text-sm font-semibold text-[hsl(222,47%,11%)] tracking-tight mb-4 flex items-center gap-2">
                        <FiCheck className="w-4 h-4 text-[hsl(222,47%,11%)]" />
                        Action Items
                      </h3>
                      {(() => {
                        const safeActionItems = Array.isArray(currentSummary?.action_items) ? currentSummary.action_items : []
                        if (safeActionItems.length === 0) return <p className="text-sm text-[hsl(215,16%,47%)] italic">No action items captured.</p>
                        return (
                          <div className="border border-[hsl(214,32%,91%)] rounded-[0.875rem] overflow-hidden">
                            {/* Table Header */}
                            <div className="grid grid-cols-12 gap-2 px-4 py-2.5 bg-[hsl(210,40%,96%)] text-xs font-semibold text-[hsl(215,16%,47%)] uppercase tracking-wider">
                              <div className="col-span-6 sm:col-span-7">Task</div>
                              <div className="col-span-3 sm:col-span-3">Owner</div>
                              <div className="col-span-3 sm:col-span-2">Due</div>
                            </div>
                            {/* Table Rows */}
                            <div className="divide-y divide-[hsl(214,32%,91%)]">
                              {safeActionItems.map((item, idx) => (
                                <div key={idx} className="grid grid-cols-12 gap-2 px-4 py-3 bg-white hover:bg-[hsl(210,40%,98%)] transition-colors items-center">
                                  <div className="col-span-6 sm:col-span-7 flex items-start gap-2">
                                    <span className="mt-1 w-5 h-5 rounded border border-[hsl(214,32%,91%)] flex items-center justify-center flex-shrink-0 text-xs text-[hsl(215,16%,47%)]">
                                      {idx + 1}
                                    </span>
                                    <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed">{item?.task ?? 'No task specified'}</p>
                                  </div>
                                  <div className="col-span-3 sm:col-span-3">
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[hsl(222,47%,11%)] text-[hsl(210,40%,98%)]">
                                      {item?.owner ?? 'Unassigned'}
                                    </span>
                                  </div>
                                  <div className="col-span-3 sm:col-span-2">
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[hsl(222,47%,11%)]">
                                      <FiClock className="w-3 h-3 text-[hsl(215,16%,47%)]" />
                                      {item?.deadline ?? 'TBD'}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      })()}
                    </div>

                    {/* Divider */}
                    <div className="border-t border-dashed border-[hsl(214,32%,91%)]" />

                    {/* Email Sign-off */}
                    <div className="pt-1">
                      <p className="text-sm text-[hsl(222,47%,11%)] leading-relaxed">
                        Please review and reach out with any questions or corrections. Let us keep the momentum going.
                      </p>
                      <div className="mt-4">
                        <p className="text-sm font-medium text-[hsl(222,47%,11%)]">Best regards,</p>
                        <p className="text-sm text-[hsl(215,16%,47%)] mt-0.5">Sales Director</p>
                        <p className="text-xs text-[hsl(215,16%,47%)] mt-0.5 italic">Generated by MeetingMind</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
