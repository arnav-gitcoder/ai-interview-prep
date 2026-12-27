const Loading = ({ children = "Loading..." }) => (
    <main className='loading-screen' role='status'>
        <h1>{children}</h1>
    </main>
)

export default Loading
