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
