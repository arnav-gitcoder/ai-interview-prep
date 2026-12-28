import { useEffect, useEffectEvent, useState } from 'react'

const LOW_SECONDS = 10

/**
 * The time left for one answer. onZero runs when it is over, and onEnd a second
 * later, so that the last spoken words can still arrive in between.
 */
const Countdown = ({ seconds, onZero, onEnd }) => {
    const [ left, setLeft ] = useState(seconds)
    const zero = useEffectEvent(onZero)
    const end = useEffectEvent(onEnd)

    useEffect(() => {
        const deadline = Date.now() + seconds * 1000
        let isOver = false

        const timer = setInterval(() => {
            const rest = Math.ceil((deadline - Date.now()) / 1000)
            setLeft(Math.max(0, rest))

            if (rest <= 0 && !isOver) {
                isOver = true
                zero()
            } else if (rest < 0) {
                clearInterval(timer)
                end()
            }
        }, 250)

        return () => clearInterval(timer)
    }, [ seconds ])

    const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`

    return (
        <span role='timer' className={`countdown ${left <= LOW_SECONDS ? 'countdown--low' : ''}`}>
            {left === 0 ? "Time is up" : `${text} left`}
        </span>
    )
}

export default Countdown
