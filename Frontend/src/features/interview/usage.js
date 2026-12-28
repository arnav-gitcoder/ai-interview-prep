import { useEffect, useSyncExternalStore } from "react"
import { api } from "../../services/api"

// One value for all pages, so it is right everywhere after an AI request.
let usage = null
const listeners = new Set()

function setUsage(value) {
    usage = value
    listeners.forEach((listener) => listener())
}

function subscribe(listener) {
    listeners.add(listener)

    return () => {
        listeners.delete(listener)
        // The next user must not see it.
        if (listeners.size === 0) usage = null
    }
}

export async function refreshUsage() {
    try {
        const response = await api.get("/api/interview/usage")
        setUsage(response.data.usage)
    } catch {
        // Only a side note on the page, so it stays away if it can't be loaded.
        setUsage(null)
    }
}

/**
 * What the user has used of the AI today, or null until it is known.
 */
export const useUsage = () => {
    useEffect(() => { refreshUsage() }, [])

    return useSyncExternalStore(subscribe, () => usage)
}
