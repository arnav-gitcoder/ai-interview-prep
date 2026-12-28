import Ratings from './Ratings'

/**
 * What the AI thinks of an answer or of code. criteria: [{ id, label }]
 */
const Feedback = ({ feedback, criteria }) => (
    <div className='feedback' role='status'>
        <p className='feedback__score'>Score: <strong>{feedback.score} / 100</strong></p>
        <Ratings items={criteria.map(({ id, label }) => ({
            label,
            rating: feedback.criteria[ id ].rating,
            text: feedback.criteria[ id ].comment
        }))} />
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
)

export default Feedback
