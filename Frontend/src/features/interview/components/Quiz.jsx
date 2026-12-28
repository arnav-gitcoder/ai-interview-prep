import { useState } from 'react'
import { generateQuiz, saveQuizResult } from '../services/interview.api'
import { getErrorMessage } from '../../../services/api'
import { pickRandom, shuffle } from '../random'
import PracticeAnswer from './PracticeAnswer'

const CHOICE_COUNT = 10
const TYPED_COUNT = 5

const keyOf = ({ section, index }) => `${section}-${index}`

/** One multiple-choice question. choice is null until the user picks an option. */
const ChoiceQuestion = ({ item, choice, onChoose }) => (
    <div className='quiz-question'>
        <h3>{item.question}</h3>
        <div className='quiz-question__options'>
            {item.options.map((option) => {
                const isChosen = choice === option
                const isCorrect = option === item.correct
                const mark = choice === null ? "" : isCorrect ? "correct" : isChosen ? "wrong" : ""

                return (
                    <button
                        key={option}
                        type='button'
                        className={`quiz-option ${mark && `quiz-option--${mark}`}`}
                        disabled={choice !== null}
                        onClick={() => { onChoose(option) }}
                    >
                        <span>{option}</span>
                        {mark && <span className='quiz-option__mark'>{isCorrect ? "Correct answer" : "Your answer"}</span>}
                    </button>
                )
            })}
        </div>
        <div role='status'>
            {choice !== null && (
                <p className='quiz-question__explanation'>
                    <strong>{choice === item.correct ? "Correct." : "Not quite."}</strong> {item.explanation}
                </p>
            )}
        </div>
    </div>
)

/**
 * Random practice in short rounds: multiple choice, or typed answers with feedback.
 */
const Quiz = ({ interviewId, report, answers, drafts, onDraft, onSaved, onQuestions }) => {
    // { mode, items, position, choices } while a round is running
    const [ round, setRound ] = useState(null)
    const [ seen, setSeen ] = useState([])
    // Which questions the AI is writing: "all" or "weak"
    const [ writing, setWriting ] = useState("")
    const [ error, setError ] = useState("")

    const startRound = (mode, items) => {
        setError("")
        setRound({ mode, items, position: 0, choices: [] })
    }

    const startChoices = (questions, alreadySeen = seen) => {
        const items = pickRandom(questions, CHOICE_COUNT, ({ _id }) => alreadySeen.includes(_id))

        if (items.length === 0) {
            setError("No questions could be written. Please try again.")
            return
        }

        setSeen([ ...alreadySeen, ...items.map(({ _id }) => _id) ])
        startRound("choice", items.map((item) => ({
            ...item,
            correct: item.options[ item.correctIndex ],
            options: shuffle(item.options)
        })))
    }

    const writeQuestions = async (focus) => {
        setError("")
        setWriting(focus)
        try {
            const known = report.quizQuestions.map(({ _id }) => _id)
            const questions = await generateQuiz(interviewId, focus)
            onQuestions(questions)
            // The new questions come first.
            startChoices(questions, known)
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            setWriting("")
        }
    }

    const startTyped = () => {
        const all = [ "technical", "behavioral" ].flatMap((section) => (
            report[ `${section}Questions` ].map((item, index) => ({ ...item, section, index }))
        ))
        const findAnswer = ({ section, index }) => answers.find((answer) => answer.section === section && answer.questionIndex === index)

        // Questions without an answer come first.
        startRound("typed", pickRandom(all, TYPED_COUNT, findAnswer))
    }

    const errorMessage = error && <p className='form-error' role='alert'>{error}</p>

    if (!round) {
        const isWriting = writing !== ""
        const hasQuestions = report.quizQuestions.length > 0

        return (
            <div className='quiz'>
                <div className='practice-cards'>
                    <div className='practice-card'>
                        <h3>Multiple choice</h3>
                        <p>{CHOICE_COUNT} random questions with instant answers.{!hasQuestions && " Writing them takes a moment the first time."}</p>
                        <button type='button' className='button primary-button' disabled={isWriting} onClick={() => { hasQuestions ? startChoices(report.quizQuestions) : writeQuestions("all") }}>
                            {writing === "all" ? "Writing questions..." : "Start quiz"}
                        </button>
                    </div>
                    <div className='practice-card'>
                        <h3>Practice my weak areas</h3>
                        <p>{CHOICE_COUNT} new questions about what you got wrong and your skill gaps. Uses 1 AI request.</p>
                        <button type='button' className='button primary-button' disabled={isWriting} onClick={() => { writeQuestions("weak") }}>
                            {writing === "weak" ? "Writing questions..." : "Practice weak areas"}
                        </button>
                    </div>
                    <div className='practice-card'>
                        <h3>Type your answers</h3>
                        <p>{TYPED_COUNT} random questions from your plan. You write the answers and get AI feedback.</p>
                        <button type='button' className='button primary-button' disabled={isWriting} onClick={startTyped}>Start writing</button>
                    </div>
                </div>
                {errorMessage}
            </div>
        )
    }

    const { mode, items, position, choices } = round
    const item = items[ position ]
    const isLast = position === items.length - 1

    const next = async () => {
        setRound({ ...round, position: position + 1 })

        if (mode !== "choice" || !isLast) return

        try {
            await saveQuizResult({ interviewId, answers: items.map(({ _id }, i) => ({ questionId: _id, option: choices[ i ] })) })
        } catch (err) {
            setError(`This result is missing from your progress. ${await getErrorMessage(err)}`)
        }
    }

    if (!item) {
        const correct = choices.filter((choice, i) => choice === items[ i ].correct).length

        return (
            <div className='quiz'>
                <div className='practice-card' role='status'>
                    {mode === "choice"
                        ? <h3>You got {correct} of {items.length} right</h3>
                        : <h3>Round finished</h3>}
                    <p>{mode === "choice"
                        ? "The next round picks other questions and mixes the options again."
                        : "Your answers and feedback are saved in the question lists of this plan."}</p>
                    <div className='practice-card__actions'>
                        <button type='button' className='button primary-button' disabled={writing !== ""} onClick={() => { mode === "choice" ? startChoices(report.quizQuestions) : startTyped() }}>Another round</button>
                        {mode === "choice" && (
                            <button type='button' className='secondary-button' disabled={writing !== ""} onClick={() => { writeQuestions("all") }}>
                                {writing === "all" ? "Writing questions..." : "Write new questions"}
                            </button>
                        )}
                        <button type='button' className='secondary-button' disabled={writing !== ""} onClick={() => { setRound(null) }}>Back</button>
                    </div>
                </div>
                {errorMessage}
            </div>
        )
    }

    const choice = choices[ position ] ?? null

    return (
        <div className='quiz'>
            <div className='quiz__progress'>
                <span>Question {position + 1} of {items.length}</span>
                <button type='button' className='link-button' onClick={() => { setRound(null) }}>Stop</button>
            </div>
            {mode === "choice" ? (
                <ChoiceQuestion
                    key={item._id}
                    item={item}
                    choice={choice}
                    onChoose={(option) => { setRound({ ...round, choices: [ ...choices, option ] }) }}
                />
            ) : (
                <div className='quiz-question'>
                    <h3>{item.question}</h3>
                    <PracticeAnswer
                        key={keyOf(item)}
                        interviewId={interviewId}
                        section={item.section}
                        questionIndex={item.index}
                        saved={answers.find((answer) => answer.section === item.section && answer.questionIndex === item.index)}
                        draft={drafts[ keyOf(item) ]}
                        onDraft={(text) => { onDraft(keyOf(item), text) }}
                        onSaved={onSaved}
                    />
                </div>
            )}
            {(mode === "typed" || choice !== null) && (
                <button type='button' className='button primary-button quiz__next' onClick={next}>
                    {isLast ? "Finish" : "Next question"}
                </button>
            )}
        </div>
    )
}

export default Quiz
