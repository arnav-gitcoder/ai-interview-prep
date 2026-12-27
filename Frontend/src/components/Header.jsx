import { useState } from "react"
import { Link } from "react-router"
import { useAuth } from "../features/auth/hooks/useAuth"
import { getErrorMessage } from "../services/api"
import "../style/header.scss"

const Header = () => {
    const { user, handleLogout } = useAuth()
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
            <div className='app-header__account'>
                {error && <span className='app-header__error' role='alert'>{error}</span>}
                <Link to='/account' className='app-header__user' aria-label={`Account: ${user.username}`}>{user.username}</Link>
                <button type='button' className='app-header__logout' onClick={onLogout}>Log out</button>
            </div>
        </header>
    )
}

export default Header
