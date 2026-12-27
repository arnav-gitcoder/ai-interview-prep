/**
 * Shown when a page crashes or its code can't be loaded, for example after a
 * new version went live. A plain link reloads everything.
 */
const ErrorPage = () => (
    <main className='loading-screen' role='alert'>
        <h1>This page could not be shown</h1>
        <p>Your saved plans and answers are safe.</p>
        <a href='/'>Reload the app</a>
    </main>
)

export default ErrorPage
