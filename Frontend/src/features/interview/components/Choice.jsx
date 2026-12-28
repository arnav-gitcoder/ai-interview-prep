import { useId } from 'react'

/**
 * A labelled drop-down list. options: [[ value, label ]]
 */
const Choice = ({ label, value, options, onChange, disabled }) => {
    const id = useId()

    return (
        <div className='choice'>
            <label htmlFor={id}>{label}</label>
            <select id={id} value={value} disabled={disabled} onChange={(e) => { onChange(options[ e.target.selectedIndex ][ 0 ]) }}>
                {options.map(([ option, text ]) => <option key={option} value={option}>{text}</option>)}
            </select>
        </div>
    )
}

export default Choice
