import { useEffect, useState } from "react"
import { getAllInterviewReports } from "../services/interview.api"
import { getErrorMessage } from "../../../services/api"

/**
 * Loads the logged in user's reports, newest first. reports is null until then.
 */
export const useReports = () => {

    const [ reports, setReports ] = useState(null)
    const [ error, setError ] = useState("")

    useEffect(() => {
        let ignore = false

        const load = async () => {
            try {
                const data = await getAllInterviewReports()
                if (!ignore) setReports(data.interviewReports)
            } catch (err) {
                const message = await getErrorMessage(err)
                if (!ignore) setError(message)
            }
        }

        load()

        return () => { ignore = true }
    }, [])

    return { reports, error }
}
