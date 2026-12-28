import { useId, useState } from 'react'
import { submitAnswer } from '../services/interview.api'
import { getErrorMessage } from '../../../services/api'
import { ANSWER_CRITERIA } from '../score'
import Feedback from './Feedback'

const MIN_CHARS = 20
const MAX_CHARS = 5000

/**
 * The answer box under a question. draft lives in the page, so closing the
 * question doesn't lose the text.
 */
const PracticeAnswer = ({ interviewId, section, questionIndex, saved, draft, onDraft, onSaved }) => {
    const inputId = useId()
    const [ sending, setSending ] = useState(false)
    const [ error, setError ] = useState("")

    const text = draft ?? saved?.answer ?? ""
    const isRated = Boolean(saved?.feedback) && text.trim() === saved.answer

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (text.trim().length < MIN_CHARS) {
            setError("Please write at least a sentence or two.")
            return
        }

        setError("")
        setSending(true)
        try {
            const data = await submitAnswer({ interviewId, section, questionIndex, answer: text })
            onSaved(data.answer)
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            setSending(false)
        }
    }

    return (
        <form className='q-card__section practice' onSubmit={handleSubmit}>
            <label className='q-card__tag q-card__tag--practice' htmlFor={inputId}>Your Answer</label>
            <textarea
                id={inputId}
                value={text}
                onChange={(e) => { onDraft(e.target.value) }}
                maxLength={MAX_CHARS}
                readOnly={sending}
                rows={5}
                placeholder='Answer as you would in the interview, then get feedback...'
            />
            {error && <p className='form-error' role='alert'>{error}</p>}
            <button className='practice__submit' disabled={sending || isRated}>
                {sending ? "Reading your answer..." : isRated ? "Edit your answer to try again" : "Get feedback"}
            </button>
            {saved?.feedback && !sending && <Feedback feedback={saved.feedback} criteria={ANSWER_CRITERIA} />}
        </form>
    )
}

export default PracticeAnswer
