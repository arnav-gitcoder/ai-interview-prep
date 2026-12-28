import { useEffect, useId, useRef, useState } from 'react'
import { answerMockInterview, finishMockInterview, startMockInterview } from '../services/interview.api'
import { getErrorMessage } from '../../../services/api'
import { canListen, canSpeak, speak, stopSpeaking, useListening } from '../hooks/useSpeech'
import { ANSWER_CRITERIA } from '../score'
import Countdown from './Countdown'
import InterviewSettings from './InterviewSettings'

const MAX_CHARS = 5000
const DEFAULT_SETTINGS = { type: "mixed", count: 5, difficulty: "standard", focus: "all", secondsPerAnswer: 0 }

const formatDate = (date) => new Date(date).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })

/** What the interviewer says next. */
function currentPrompt({ questions, nextStep }) {
    if (!nextStep) return "Thank you, that was my last question."

    const item = questions[ nextStep.questionIndex ]
    if (nextStep.part === "followUpAnswer") return [ item.reply, item.followUp ].filter(Boolean).join(" ")

    // The reply to the last answer, unless it came with a follow-up question.
    const last = questions[ nextStep.questionIndex - 1 ]
    return [ last && !last.followUp && last.reply, item.question ].filter(Boolean).join(" ")
}

/** Everything said before the current prompt, as [ who, text ]. */
function transcriptOf({ questions, nextStep }) {
    const lines = []

    questions.forEach((item, index) => {
        if (item.answer === null) return

        const prompt = currentPrompt({ questions, nextStep: { questionIndex: index, part: "answer" } })
        lines.push([ "interviewer", prompt ], [ "you", item.answer ])

        if (item.followUp && item.followUpAnswer !== null) {
            lines.push([ "interviewer", currentPrompt({ questions, nextStep: { questionIndex: index, part: "followUpAnswer" } }) ], [ "you", item.followUpAnswer ])
        }
    })

    const last = questions.at(-1)
    if (!nextStep && last.reply && !last.followUp) lines.push([ "interviewer", last.reply ])

    return lines
}

const Bubble = ({ who, children }) => (
    <li className={`bubble bubble--${who}`}>
        <span className='bubble__who'>{who === "you" ? "You" : "Interviewer"}</span>
        <p>{children || "(skipped)"}</p>
    </li>
)

const Results = ({ interview, onClose }) => {
    const { feedback, questions } = interview

    return (
        <div className='mock'>
            <div className='feedback'>
                <p className='feedback__score' role='status'>Interview score: <strong>{feedback.score} / 100</strong></p>
                {feedback.strengths.length > 0 && (
                    <>
                        <h4>What works</h4>
                        <ul>{feedback.strengths.map((text, i) => <li key={i}>{text}</li>)}</ul>
                    </>
                )}
                <h4>What to improve</h4>
                <ul>{feedback.improvements.map((text, i) => <li key={i}>{text}</li>)}</ul>
                <p className='feedback__note'>Written by AI for practice. It can be wrong, and it doesn't predict a hiring decision.</p>
            </div>
            {questions.map((item, index) => {
                const rated = feedback.questions[ index ]

                return (
                    <details key={index} className='mock-result'>
                        <summary>
                            <span>{item.question}</span>
                            <span className='mock-result__score'>{rated.score} / 100</span>
                        </summary>
                        <p>{rated.comment}</p>
                        <p className='mock-result__ratings'>{ANSWER_CRITERIA.map(({ id, label }) => `${label}: ${rated[ id ]} / 4`).join(" · ")}</p>
                        <h4>Your answer</h4>
                        <p>{item.answer || "(skipped)"}</p>
                        {item.followUp && (
                            <>
                                <h4>{item.followUp}</h4>
                                <p>{item.followUpAnswer || "(skipped)"}</p>
                            </>
                        )}
                        <h4>Model answer</h4>
                        <p>{item.modelAnswer}</p>
                    </details>
                )
            })}
            <button type='button' className='secondary-button' onClick={onClose}>Back</button>
        </div>
    )
}

/**
 * A practice interview: the AI asks, the user types or speaks, and all answers
 * are rated at the end.
 */
const MockInterview = ({ interviewId, report, interviews, active, onSaved }) => {
    const inputId = useId()
    const [ openId, setOpenId ] = useState(null)
    const [ text, setText ] = useState("")
    // What the user is waiting for: "start", "answer" or "finish"
    const [ waiting, setWaiting ] = useState("")
    const [ error, setError ] = useState("")
    const [ settings, setSettings ] = useState(DEFAULT_SETTINGS)
    const [ readAloud, setReadAloud ] = useState(false)
    const microphone = useListening((phrase) => {
        setText((current) => `${current} ${phrase}`.trim().slice(0, MAX_CHARS))
    }, active)
    const end = useRef(null)

    const open = interviews.find((item) => item._id === openId)
    const unfinished = interviews.find((item) => !item.feedback)
    const finished = interviews.filter((item) => item.feedback)

    // Keeps the newest question and the answer box in view.
    const answered = open && transcriptOf(open).length
    useEffect(() => {
        if (answered) end.current?.scrollIntoView({ block: "nearest" })
    }, [ answered ])

    const run = async (name, request) => {
        setError("")
        setWaiting(name)
        try {
            const interview = await request()
            onSaved(interview)
            return interview
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            setWaiting("")
        }
    }

    const show = (interview) => {
        setError("")
        setText("")
        setOpenId(interview._id)
        if (readAloud && !interview.feedback) speak(currentPrompt(interview))
    }

    const close = () => {
        microphone.cancel()
        stopSpeaking()
        setError("")
        setOpenId(null)
    }

    const start = async () => {
        const interview = await run("start", () => startMockInterview(interviewId, settings))
        if (interview) show(interview)
    }

    const finish = (interview) => {
        microphone.cancel()
        stopSpeaking()
        return run("finish", () => finishMockInterview(interview._id))
    }

    const send = async (answer) => {
        microphone.cancel()
        stopSpeaking()

        const interview = await run("answer", () => answerMockInterview({ mockInterviewId: open._id, step: open.nextStep, answer }))
        if (!interview) return

        setText("")
        if (readAloud) speak(currentPrompt(interview))
        if (!interview.nextStep && interview.questions.some((item) => item.answer)) await finish(interview)
    }

    const errorMessage = error && <p className='form-error' role='alert'>{error}</p>

    if (!open) {
        return (
            <div className='mock'>
                <div className='practice-card'>
                    <h3>Practice with an AI interviewer</h3>
                    <p>The interviewer also asks follow-up questions about what you say. Type your answers{canListen && " or speak them"}, and get a score and advice at the end. Allow about 3 minutes for each question.</p>
                    <InterviewSettings settings={settings} onChange={setSettings} report={report} disabled={waiting !== ""} />
                    {canSpeak && (
                        <label className='mock__toggle'>
                            <input type='checkbox' checked={readAloud} onChange={(e) => { setReadAloud(e.target.checked) }} />
                            Read the questions aloud
                        </label>
                    )}
                    <div className='practice-card__actions'>
                        {unfinished && <button type='button' className='button primary-button' disabled={waiting !== ""} onClick={() => { show(unfinished) }}>Continue interview</button>}
                        <button type='button' className={unfinished ? 'secondary-button' : 'button primary-button'} disabled={waiting !== ""} onClick={start}>
                            {waiting === "start" ? "Starting..." : unfinished ? "Start over" : "Start interview"}
                        </button>
                    </div>
                </div>
                {errorMessage}
                {finished.length > 0 && (
                    <div className='mock-history'>
                        <h3>Earlier interviews</h3>
                        <ul>
                            {finished.map((item) => (
                                <li key={item._id}>
                                    <button type='button' onClick={() => { show(item) }}>
                                        <span>{formatDate(item.createdAt)}</span>
                                        <span>{item.feedback.score} / 100</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        )
    }

    if (open.feedback) {
        return <Results interview={open} onClose={close} />
    }

    const { nextStep, questions } = open
    const secondsPerAnswer = open.settings?.secondsPerAnswer
    const hasAnswer = questions.some((item) => item.answer)
    const isBusy = waiting !== ""

    return (
        <div className='mock'>
            <div className='quiz__progress'>
                <span>{nextStep ? `Question ${nextStep.questionIndex + 1} of ${questions.length}` : "All questions answered"}</span>
                {/* Starts over when the user comes back from another section. */}
                {secondsPerAnswer > 0 && nextStep && active && !isBusy && (
                    <Countdown
                        key={`${nextStep.questionIndex}-${nextStep.part}`}
                        seconds={secondsPerAnswer}
                        onZero={microphone.stop}
                        // Without an answer nothing is sent, so an empty chair can't skip the whole interview.
                        onEnd={() => { if (text.trim()) send(text) }}
                    />
                )}
                <button type='button' className='link-button' onClick={close}>Pause</button>
            </div>
            <ol className='mock__chat' aria-live='polite'>
                <Bubble who='interviewer'>{`Hello! I'm your AI interviewer for the ${report.title} role. Take your time, and answer as you would in a real interview.`}</Bubble>
                {transcriptOf(open).map(([ who, line ], i) => <Bubble key={i} who={who}>{line}</Bubble>)}
                <Bubble who='interviewer'>
                    {waiting === "answer" ? "..." : waiting === "finish" ? "I'm reading all your answers now. This takes a few seconds." : currentPrompt(open)}
                </Bubble>
            </ol>
            {nextStep ? (
                <form className='practice' onSubmit={(e) => { e.preventDefault(); send(text) }}>
                    <label className='q-card__tag q-card__tag--practice' htmlFor={inputId}>Your Answer</label>
                    <textarea
                        id={inputId}
                        value={text}
                        onChange={(e) => { setText(e.target.value) }}
                        maxLength={MAX_CHARS}
                        readOnly={isBusy}
                        rows={5}
                        placeholder={canListen ? "Type your answer, or press Speak..." : "Type your answer..."}
                    />
                    {microphone.error && <p className='form-error' role='alert'>{microphone.error}</p>}
                    <div className='practice-card__actions'>
                        <button className='practice__submit' disabled={isBusy || !text.trim()}>{waiting === "answer" ? "Sending..." : "Send answer"}</button>
                        {canListen && (
                            <button type='button' className={`secondary-button ${microphone.listening ? 'secondary-button--on' : ''}`} aria-pressed={microphone.listening} disabled={isBusy} onClick={microphone.listening ? microphone.stop : microphone.start}>
                                {microphone.listening ? "Stop listening" : "Speak"}
                            </button>
                        )}
                        <button type='button' className='link-button' disabled={isBusy} onClick={() => { send("") }}>Skip question</button>
                        {hasAnswer && <button type='button' className='link-button' disabled={isBusy} onClick={() => { finish(open) }}>End and get my score</button>}
                    </div>
                </form>
            ) : hasAnswer ? (
                <button type='button' className='button primary-button quiz__next' disabled={isBusy} onClick={() => { finish(open) }}>
                    {waiting === "finish" ? "Rating your answers..." : "Get my score"}
                </button>
            ) : (
                <p className='form-notice'>You skipped every question, so there is nothing to rate. Press Pause, then start over.</p>
            )}
            {errorMessage}
            <div ref={end} />
        </div>
    )
}

export default MockInterview
