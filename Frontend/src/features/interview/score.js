/**
 * What answers are rated on, in single questions and in mock interviews.
 */
export const ANSWER_CRITERIA = [
    { id: 'relevance', label: 'Answers the question' },
    { id: 'substance', label: 'Correct and convincing' },
    { id: 'detail', label: 'Enough detail' },
    { id: 'structure', label: 'Clear structure' },
]

/**
 * What code is rated on.
 */
export const CODE_CRITERIA = [
    { id: 'correctness', label: 'Correct result' },
    { id: 'edgeCases', label: 'Edge cases' },
    { id: 'efficiency', label: 'Efficiency' },
    { id: 'readability', label: 'Readable code' },
]

/**
 * The colour class and wording for a match score.
 */
export function describeScore(score) {
    if (score >= 80) {
        return { className: "score--high", label: "Strong match for this role" }
    }

    if (score >= 60) {
        return { className: "score--mid", label: "Fair match, with some gaps to close" }
    }

    return { className: "score--low", label: "Low match, so focus on the skill gaps" }
}
