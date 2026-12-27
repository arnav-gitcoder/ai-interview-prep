import { useEffect, useState } from "react"
import { getInterviewReportById } from "../services/interview.api"
import { getErrorMessage } from "../../../services/api"

const EMPTY = { id: null, report: null, answers: [], error: "" }

/**
 * Loads one report with the user's practice answers. While a different report
 * loads, everything is empty.
 */
export const useReport = (interviewId) => {

    const [ result, setResult ] = useState(EMPTY)

    useEffect(() => {
        let ignore = false

        const load = async () => {
            try {
                const data = await getInterviewReportById(interviewId)
                if (!ignore) setResult({ id: interviewId, report: data.interviewReport, answers: data.answers, error: "" })
            } catch (err) {
                const message = await getErrorMessage(err)
                if (!ignore) setResult({ ...EMPTY, id: interviewId, error: message })
            }
        }

        load()

        return () => { ignore = true }
    }, [ interviewId ])

    // Keeps a new answer when its question is closed and opened again.
    const saveAnswer = (saved) => {
        setResult((current) => ({
            ...current,
            answers: [
                ...current.answers.filter((item) => item.section !== saved.section || item.questionIndex !== saved.questionIndex),
                saved
            ]
        }))
    }

    const { report, answers, error } = result.id === interviewId ? result : EMPTY

    return { report, answers, error, saveAnswer }
}
