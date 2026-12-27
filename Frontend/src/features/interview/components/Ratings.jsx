const MAX_RATING = 4

/**
 * Shows what a score is made of. items: [{ label, rating, text }]
 */
const Ratings = ({ items }) => (
    <ul className='ratings'>
        {items.map(({ label, rating, text }) => (
            <li key={label}>
                <div className='ratings__head'>
                    <span>{label}</span>
                    <span>{rating} / {MAX_RATING}</span>
                </div>
                <div className='ratings__bar'><span style={{ width: `${rating / MAX_RATING * 100}%` }} /></div>
                <p>{text}</p>
            </li>
        ))}
    </ul>
)

export default Ratings
