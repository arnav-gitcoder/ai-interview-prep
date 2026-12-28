import { useState } from "react"
import { Link, NavLink } from "react-router"
import { useAuth } from "../features/auth/hooks/useAuth"
import { getErrorMessage } from "../services/api"
import "../style/header.scss"

/**
 * isDemo is set on the pages of the sample plan, where nobody has to be logged in.
 */
const Header = ({ isDemo = false }) => {
    const { user, loading, handleLogout } = useAuth()
    const [ error, setError ] = useState("")

    const onLogout = async () => {
        setError("")
        try {
            await handleLogout()
        } catch (err) {
            setError(await getErrorMessage(err))
        }
    }

    return (
        <header className='app-header'>
            <Link to='/' className='app-header__brand'>AI Interview Prep</Link>
            <nav className='app-header__nav'>
                {isDemo && <NavLink to='/demo' end>Sample plan</NavLink>}
                <NavLink to={isDemo ? '/demo/progress' : '/progress'}>Progress</NavLink>
            </nav>
            <div className='app-header__account'>
                {error && <span className='app-header__error' role='alert'>{error}</span>}
                {!user && !loading && <Link to='/login' className='app-header__logout'>Log in</Link>}
                {user && <Link to='/account' className='app-header__user' aria-label={`Account: ${user.username}`}>{user.username}</Link>}
                {user && <button type='button' className='app-header__logout' onClick={onLogout}>Log out</button>}
            </div>
        </header>
    )
}

export default Header
