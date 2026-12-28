import { useEffect, useRef, useState } from "react"

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

export const canListen = Boolean(SpeechRecognition)
export const canSpeak = "speechSynthesis" in window

const PROBLEMS = {
    "not-allowed": "Please allow the microphone in your browser, or type your answer.",
    "audio-capture": "No microphone was found. You can type your answer.",
    "network": "Your browser's speech service could not be reached. You can type your answer."
}

export function speak(text) {
    if (!canSpeak) return

    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))
}

export function stopSpeaking() {
    if (canSpeak) window.speechSynthesis.cancel()
}

/**
 * Turns speech into text with the browser's own speech service. onText gets each
 * finished phrase. Leaving the page, or setting active to false, stops the microphone
 * and the reading aloud.
 */
export const useListening = (onText, active) => {

    const [ listening, setListening ] = useState(false)
    const [ error, setError ] = useState("")
    const recognition = useRef(null)

    useEffect(() => () => {
        recognition.current?.abort()
        stopSpeaking()
    }, [])

    useEffect(() => {
        if (active) return

        recognition.current?.abort()
        stopSpeaking()
    }, [ active ])

    // Keeps the phrase that is being spoken. cancel drops it.
    const stop = () => { recognition.current?.stop() }
    const cancel = () => { recognition.current?.abort() }

    const start = () => {
        // The microphone would hear the question.
        stopSpeaking()
        setError("")

        const current = new SpeechRecognition()
        current.continuous = true
        current.lang = navigator.language

        current.onresult = (event) => {
            for (let i = event.resultIndex; i < event.results.length; i++) {
                if (event.results[ i ].isFinal) onText(event.results[ i ][ 0 ].transcript.trim())
            }
        }
        current.onerror = (event) => { setError(PROBLEMS[ event.error ] ?? "") }
        current.onend = () => { setListening(false) }

        recognition.current = current
        current.start()
        setListening(true)
    }

    return { listening, error, start, stop, cancel }
}
