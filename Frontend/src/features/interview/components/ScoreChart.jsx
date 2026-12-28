import { useEffect, useRef, useState } from 'react'

const HEIGHT = 240
const MARGIN = { top: 12, right: 16, bottom: 28, left: 34 }
const TICKS = [ 0, 25, 50, 75, 100 ]
// More points than this can't be told apart on a phone.
const MAX_POINTS = 40

const formatDate = (date) => new Date(date).toLocaleDateString([], { day: "numeric", month: "short" })

/**
 * Scores in the order they were reached, with one line for each kind.
 * kinds: [{ id, label }]. The colors are in progress.scss.
 */
const ScoreChart = ({ scores, kinds }) => {
    const container = useRef(null)
    const [ width, setWidth ] = useState(600)
    const [ active, setActive ] = useState(null)

    useEffect(() => {
        const observer = new ResizeObserver(([ entry ]) => { setWidth(entry.contentRect.width) })
        observer.observe(container.current)

        return () => observer.disconnect()
    }, [])

    const shown = scores.slice(-MAX_POINTS)
    const innerWidth = width - MARGIN.left - MARGIN.right
    const x = (index) => MARGIN.left + (shown.length === 1 ? innerWidth / 2 : index / (shown.length - 1) * innerWidth)
    const y = (score) => MARGIN.top + (1 - score / 100) * (HEIGHT - MARGIN.top - MARGIN.bottom)

    const points = shown.map((item, index) => ({ ...item, x: x(index), y: y(item.score) }))
    const usedKinds = kinds.filter(({ id }) => points.some(({ kind }) => kind === id))
    const point = points[ active ]

    const findNearest = (event) => {
        const position = event.clientX - container.current.getBoundingClientRect().left
        const distances = points.map((item) => Math.abs(item.x - position))
        setActive(distances.indexOf(Math.min(...distances)))
    }

    const move = (event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[ event.key ]
        if (!step) return

        event.preventDefault()
        setActive((current) => Math.min(points.length - 1, Math.max(0, (current ?? points.length - (step < 0 ? 0 : 1)) + step)))
    }

    return (
        <figure className='score-chart'>
            {usedKinds.length > 1 && (
                <ul className='score-chart__legend'>
                    {usedKinds.map(({ id, label }) => <li key={id} className={`series series--${id}`}><span />{label}</li>)}
                </ul>
            )}
            <div className='score-chart__plot' ref={container}>
                <svg
                    width={width}
                    height={HEIGHT}
                    role='img'
                    aria-label='Scores from 0 to 100 over time. Use the left and right arrow keys to read them one by one.'
                    tabIndex={0}
                    onPointerMove={findNearest}
                    onPointerDown={findNearest}
                    onPointerLeave={() => { setActive(null) }}
                    onBlur={() => { setActive(null) }}
                    onKeyDown={move}
                >
                    {TICKS.map((tick) => (
                        <g key={tick}>
                            <line className='score-chart__grid' x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
                            {tick % 50 === 0 && <text x={MARGIN.left - 8} y={y(tick)} dy='0.32em' textAnchor='end'>{tick}</text>}
                        </g>
                    ))}
                    <text x={points[ 0 ].x} y={HEIGHT - 8} textAnchor={points.length === 1 ? "middle" : "start"}>{formatDate(points[ 0 ].date)}</text>
                    {points.length > 1 && <text x={points.at(-1).x} y={HEIGHT - 8} textAnchor='end'>{formatDate(points.at(-1).date)}</text>}
                    {point && <line className='score-chart__crosshair' x1={point.x} x2={point.x} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} />}
                    {usedKinds.map(({ id }) => {
                        const own = points.filter(({ kind }) => kind === id)

                        return (
                            <g key={id} className={`series series--${id}`}>
                                <polyline points={own.map((item) => `${item.x},${item.y}`).join(" ")} />
                                {own.map((item) => <circle key={item.id} cx={item.x} cy={item.y} r={item === point ? 6 : 4.5} />)}
                            </g>
                        )
                    })}
                </svg>
                {point && (
                    <div className='score-chart__tooltip' role='status' style={{ left: Math.min(Math.max(point.x, 90), width - 90) }}>
                        <strong>{point.score} / 100</strong>
                        <span className={`series series--${point.kind}`}><span />{kinds.find(({ id }) => id === point.kind).label}</span>
                        <span>{formatDate(point.date)}, {point.title}</span>
                    </div>
                )}
            </div>
            <details>
                <summary>Show as a table</summary>
                <div className='score-chart__table'>
                    <table>
                        <thead><tr><th>Date</th><th>Kind</th><th>Plan</th><th>Score</th></tr></thead>
                        <tbody>
                            {scores.toReversed().map((item) => (
                                <tr key={item.id}>
                                    <td>{formatDate(item.date)}</td>
                                    <td>{kinds.find(({ id }) => id === item.kind).label}</td>
                                    <td>{item.title}</td>
                                    <td>{item.score}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </figure>
    )
}

export default ScoreChart
