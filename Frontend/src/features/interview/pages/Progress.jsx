import '../style/progress.scss'
import { Link } from 'react-router'
import { useProgress } from '../hooks/useProgress'
import { ANSWER_CRITERIA } from '../score'
import Loading from '../../../components/Loading'
import ScoreChart from '../components/ScoreChart'

const KINDS = [
    { id: 'quiz', label: 'Quiz' },
    { id: 'interview', label: 'Mock interview' },
    { id: 'coding', label: 'Coding' },
]

const MAX_TOPICS = 6
const MAX_RATING = 4

const average = (numbers) => Math.round(numbers.reduce((sum, number) => sum + number, 0) / numbers.length)

const Bar = ({ label, share, value }) => (
    <li>
        <div className='bars__head'>
            <span>{label}</span>
            <span>{value}</span>
        </div>
        <div className='bars__track'><span style={{ width: `${share * 100}%` }} /></div>
    </li>
)

/**
 * All scores over time, and what to practice next.
 */
const Progress = ({ isDemo = false }) => {
    const { progress, error } = useProgress(isDemo)

    if (error) {
        return (
            <main className='loading-screen'>
                <h1>{error}</h1>
                <Link to='/'>Back to my plans</Link>
            </main>
        )
    }

    if (!progress) {
        return <Loading>Loading your progress...</Loading>
    }

    const { scores, topics, criteria, answerCount } = progress
    // Topics with every answer right need no practice.
    const weakTopics = topics.filter(({ correct, total }) => correct < total).slice(0, MAX_TOPICS)

    return (
        <main className='progress-page'>
            <h1>Your progress</h1>

            {scores.length === 0 ? (
                <p className='progress-page__empty'>Finish a quiz, a mock interview or a coding problem, and your scores appear here. <Link to='/'>Open a plan</Link></p>
            ) : (
                <>
                    <ul className='stats'>
                        {KINDS.map(({ id, label }) => {
                            const own = scores.filter(({ kind }) => kind === id).map(({ score }) => score)

                            return (
                                <li key={id}>
                                    <span>{label} average</span>
                                    <strong>{own.length ? average(own) : "–"}</strong>
                                    <span>{own.length === 1 ? "1 result" : `${own.length} results`}</span>
                                </li>
                            )
                        })}
                    </ul>

                    <section>
                        <h2>Scores over time</h2>
                        <ScoreChart scores={scores} kinds={KINDS} />
                    </section>
                </>
            )}

            <div className='progress-page__columns'>
                {topics.length > 0 && (
                    <section>
                        <h2>Weakest quiz topics</h2>
                        {weakTopics.length === 0
                            ? <p className='progress-page__note'>You got every question right so far.</p>
                            : (
                                <>
                                    <ul className='bars'>
                                        {weakTopics.map(({ topic, correct, total }) => <Bar key={topic} label={topic} share={correct / total} value={`${correct} of ${total} right`} />)}
                                    </ul>
                                    <p className='progress-page__note'>To train these, open a plan and choose Quick Practice, then Practice my weak areas.</p>
                                </>
                            )}
                    </section>
                )}

                {criteria && (
                    <section>
                        <h2>Your answers on average</h2>
                        <ul className='bars'>
                            {ANSWER_CRITERIA.map(({ id, label }) => <Bar key={id} label={label} share={criteria[ id ] / MAX_RATING} value={`${criteria[ id ]} / ${MAX_RATING}`} />)}
                        </ul>
                        <p className='progress-page__note'>From {answerCount} rated {answerCount === 1 ? "answer" : "answers"} in questions and mock interviews.</p>
                    </section>
                )}
            </div>
        </main>
    )
}

export default Progress
