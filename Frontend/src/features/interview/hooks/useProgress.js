import { useEffect, useState } from "react"
import { getProgress } from "../services/interview.api"
import { getErrorMessage } from "../../../services/api"

/**
 * Loads the user's scores and weak topics, or those of the sample. progress is null
 * until then.
 */
export const useProgress = (isDemo) => {

    const [ progress, setProgress ] = useState(null)
    const [ error, setError ] = useState("")

    useEffect(() => {
        let ignore = false

        const load = async () => {
            try {
                const data = isDemo ? (await import("../demoPlan")).demoProgress : await getProgress()
                if (!ignore) setProgress(data)
            } catch (err) {
                const message = await getErrorMessage(err)
                if (!ignore) setError(message)
            }
        }

        load()

        return () => { ignore = true }
    }, [ isDemo ])

    return { progress, error }
}
