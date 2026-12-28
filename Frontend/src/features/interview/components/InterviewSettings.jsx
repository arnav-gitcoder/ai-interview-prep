import Choice from './Choice'

const TYPES = [ [ "mixed", "Technical and behavioral" ], [ "technical", "Technical" ], [ "behavioral", "Behavioral and HR" ] ]
const COUNTS = [ 3, 5, 8, 10 ].map((count) => [ count, String(count) ])
const DIFFICULTIES = [ [ "easy", "Easy" ], [ "standard", "Level of the job" ], [ "hard", "Hard" ] ]
const TIMES = [ [ 0, "No limit" ], [ 60, "1 minute" ], [ 120, "2 minutes" ], [ 180, "3 minutes" ] ]

/** The same rule as in mockInterview.controller.js, to say what a start costs. */
function needsNewQuestions({ type, count, difficulty, focus }, report) {
    const technical = { mixed: Math.ceil(count * 0.6), technical: count, behavioral: 0 }[ type ]

    return difficulty !== "standard" || focus === "weak"
        || report.technicalQuestions.length < technical
        || report.behavioralQuestions.length < count - technical
}

const InterviewSettings = ({ settings, onChange, report, disabled }) => {
    const set = (name) => (value) => { onChange({ ...settings, [ name ]: value }) }

    return (
        <>
            <div className='choices'>
                <Choice label='Type' value={settings.type} options={TYPES} onChange={set("type")} disabled={disabled} />
                <Choice label='Questions' value={settings.count} options={COUNTS} onChange={set("count")} disabled={disabled} />
                <Choice label='Difficulty' value={settings.difficulty} options={DIFFICULTIES} onChange={set("difficulty")} disabled={disabled} />
                <Choice label='Time per answer' value={settings.secondsPerAnswer} options={TIMES} onChange={set("secondsPerAnswer")} disabled={disabled} />
            </div>
            <label className='mock__toggle'>
                <input
                    type='checkbox'
                    checked={settings.focus === "weak"}
                    disabled={disabled}
                    onChange={(e) => { set("focus")(e.target.checked ? "weak" : "all") }}
                />
                Practice my weak areas
            </label>
            <p className='choices__note'>
                {needsNewQuestions(settings, report)
                    ? "The AI writes new questions for this. That takes a moment and uses 1 AI request."
                    : "The questions come from your plan, in random order."}
            </p>
        </>
    )
}

export default InterviewSettings
