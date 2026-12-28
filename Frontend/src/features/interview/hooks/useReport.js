import { useEffect, useState } from "react"
import { getInterviewReportById } from "../services/interview.api"
import { DEMO_ID } from "../demo"
import { getErrorMessage } from "../../../services/api"

const EMPTY = { id: null, report: null, answers: [], mockInterviews: [], challenges: [], error: "" }

/**
 * Loads one report with everything the user practiced on it. While a different report
 * loads, everything is empty.
 */
export const useReport = (interviewId) => {

    const [ result, setResult ] = useState(EMPTY)

    useEffect(() => {
        let ignore = false

        const load = async () => {
            try {
                const data = interviewId === DEMO_ID ? (await import("../demoPlan")).demoPlan : await getInterviewReportById(interviewId)
                if (!ignore) setResult({ id: interviewId, report: data.interviewReport, answers: data.answers, mockInterviews: data.mockInterviews, challenges: data.challenges, error: "" })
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

    const saveQuizQuestions = (quizQuestions) => {
        setResult((current) => ({ ...current, report: { ...current.report, quizQuestions } }))
    }

    // Newest first. There is at most one unfinished interview, so a new one replaces it.
    const saveMockInterview = (saved) => {
        setResult((current) => ({
            ...current,
            mockInterviews: [ saved, ...current.mockInterviews.filter((item) => item._id !== saved._id && item.feedback) ]
        }))
    }

    const saveChallenge = (saved) => {
        setResult((current) => ({
            ...current,
            challenges: current.challenges.some((item) => item._id === saved._id)
                ? current.challenges.map((item) => item._id === saved._id ? saved : item)
                : [ saved, ...current.challenges ]
        }))
    }

    const { report, answers, mockInterviews, challenges, error } = result.id === interviewId ? result : EMPTY

    return { report, answers, mockInterviews, challenges, error, saveAnswer, saveQuizQuestions, saveMockInterview, saveChallenge }
}
