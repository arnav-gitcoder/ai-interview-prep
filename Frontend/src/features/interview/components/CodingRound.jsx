import { lazy, Suspense, useState } from 'react'
import '../style/coding.scss'
import { createChallenge, submitCode } from '../services/interview.api'
import { getErrorMessage } from '../../../services/api'
import { CODE_CRITERIA } from '../score'
import Choice from './Choice'
import Feedback from './Feedback'

// The editor is large, so it loads when the first problem opens.
const CodeEditor = lazy(() => import('./CodeEditor'))

const MAX_CHARS = 10000
const LANGUAGES = [ [ "javascript", "JavaScript" ], [ "python", "Python" ], [ "java", "Java" ], [ "cpp", "C++" ] ]
const DIFFICULTIES = [ [ "easy", "Easy" ], [ "medium", "Medium" ], [ "hard", "Hard" ] ]

const labelOf = (options, value) => options.find(([ option ]) => option === value)[ 1 ]

const Problem = ({ challenge }) => (
    <div className='problem'>
        <h3>{challenge.title}</h3>
        <p className='problem__meta'>{labelOf(DIFFICULTIES, challenge.difficulty)} · {labelOf(LANGUAGES, challenge.language)}</p>
        <p>{challenge.statement}</p>
        {challenge.examples.map(({ input, output, explanation }, i) => (
            <div key={i} className='problem__example'>
                <h4>Example {i + 1}</h4>
                <pre>{`Input:  ${input}\nOutput: ${output}`}</pre>
                {explanation && <p>{explanation}</p>}
            </div>
        ))}
        {challenge.constraints.length > 0 && (
            <>
                <h4>Limits</h4>
                <ul>{challenge.constraints.map((text, i) => <li key={i}>{text}</li>)}</ul>
            </>
        )}
    </div>
)

/**
 * Coding problems for the job: the AI writes one, the user solves it in an editor,
 * and the AI reviews the code. drafts holds unsent code by problem.
 */
const CodingRound = ({ interviewId, challenges, drafts, onDraft, onSaved }) => {
    const [ language, setLanguage ] = useState("javascript")
    const [ difficulty, setDifficulty ] = useState("easy")
    const [ openId, setOpenId ] = useState(null)
    // What the user is waiting for: "problem" or "feedback"
    const [ waiting, setWaiting ] = useState("")
    const [ error, setError ] = useState("")

    const run = async (name, request) => {
        setError("")
        setWaiting(name)
        try {
            const challenge = await request()
            onSaved(challenge)
            setOpenId(challenge._id)
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            setWaiting("")
        }
    }

    const show = (id) => {
        setError("")
        setOpenId(id)
    }

    const open = challenges.find(({ _id }) => _id === openId)
    const errorMessage = error && <p className='form-error' role='alert'>{error}</p>
    const isBusy = waiting !== ""

    if (!open) {
        return (
            <div className='mock'>
                <div className='practice-card'>
                    <h3>Solve a coding problem</h3>
                    <p>The AI writes a problem that fits the job. You solve it in the editor and get a review of your code. Each problem and each review uses 1 AI request.</p>
                    <div className='choices'>
                        <Choice label='Language' value={language} options={LANGUAGES} onChange={setLanguage} disabled={isBusy} />
                        <Choice label='Difficulty' value={difficulty} options={DIFFICULTIES} onChange={setDifficulty} disabled={isBusy} />
                    </div>
                    <button type='button' className='button primary-button' disabled={isBusy} onClick={() => { run("problem", () => createChallenge({ interviewId, language, difficulty })) }}>
                        {isBusy ? "Writing a problem..." : "Get a problem"}
                    </button>
                </div>
                {errorMessage}
                {challenges.length > 0 && (
                    <div className='mock-history'>
                        <h3>Your problems</h3>
                        <ul>
                            {challenges.map((item) => (
                                <li key={item._id}>
                                    <button type='button' disabled={isBusy} onClick={() => { show(item._id) }}>
                                        <span>{item.title} ({labelOf(LANGUAGES, item.language)})</span>
                                        <span>{item.feedback ? `${item.feedback.score} / 100` : "Not rated"}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        )
    }

    const key = `code-${open._id}`
    const code = drafts[ key ] ?? (open.code || open.starterCode)
    const isRated = Boolean(open.feedback) && code === open.code
    const isTooLong = code.length > MAX_CHARS

    return (
        <div className='mock'>
            <div className='quiz__progress'>
                <span>Coding round</span>
                <button type='button' className='link-button' disabled={isBusy} onClick={() => { show(null) }}>Back to all problems</button>
            </div>
            <Problem challenge={open} />
            <Suspense fallback={<p className='form-notice'>Loading the editor...</p>}>
                <CodeEditor key={open._id} initialCode={code} language={open.language} onChange={(text) => { onDraft(key, text) }} />
            </Suspense>
            <p className='choices__note'>Your code isn't run. The AI reads it, so test it yourself too. To leave the editor with the keyboard, press Esc, then Tab.</p>
            {isTooLong && <p className='form-error' role='alert'>The code can have at most {MAX_CHARS} characters.</p>}
            {errorMessage}
            <button
                type='button'
                className='button primary-button'
                disabled={isBusy || isRated || isTooLong || !code.trim() || code === open.starterCode}
                onClick={() => { run("feedback", () => submitCode({ challengeId: open._id, code })) }}
            >
                {isBusy ? "Reading your code..." : isRated ? "Edit your code to try again" : "Get feedback"}
            </button>
            {open.feedback && !isBusy && (
                <>
                    <Feedback feedback={open.feedback} criteria={CODE_CRITERIA} />
                    <details className='mock-result'>
                        <summary>Show a model solution</summary>
                        <p>{open.approach}</p>
                        <pre className='problem__solution'>{open.solution}</pre>
                    </details>
                </>
            )}
        </div>
    )
}

export default CodingRound
