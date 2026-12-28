import { useUsage } from '../usage'

/**
 * How much of the AI the user has used today.
 */
const AiUsage = () => {
    const usage = useUsage()

    if (!usage) return null

    const { requestsLeft, requestLimit, tokensUsed, resetsAt } = usage
    const resetTime = new Date(resetsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })

    return (
        <p className='ai-usage'>
            <strong>{requestsLeft} of {requestLimit}</strong> AI requests left today
            <span>{tokensUsed.toLocaleString()} tokens used. Resets at {resetTime}.</span>
        </p>
    )
}

export default AiUsage
