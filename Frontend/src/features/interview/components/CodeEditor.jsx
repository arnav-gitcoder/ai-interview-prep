import { useEffect, useEffectEvent, useRef } from 'react'
import { basicSetup, EditorView } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { indentWithTab } from '@codemirror/commands'
import { indentUnit } from '@codemirror/language'
import { oneDark } from '@codemirror/theme-one-dark'
import { cpp } from '@codemirror/lang-cpp'
import { java } from '@codemirror/lang-java'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'

const LANGUAGES = { javascript, python, java, cpp }

/**
 * A code editor. It keeps its own text: `initialCode` is only read at the start, so
 * give it a new key to load other code.
 */
const CodeEditor = ({ initialCode, language, onChange }) => {
    const container = useRef(null)
    const change = useEffectEvent(onChange)
    const getInitialCode = useEffectEvent(() => initialCode)

    useEffect(() => {
        const view = new EditorView({
            parent: container.current,
            state: EditorState.create({
                doc: getInitialCode(),
                extensions: [
                    basicSetup,
                    keymap.of([ indentWithTab ]),
                    indentUnit.of("    "),
                    LANGUAGES[ language ](),
                    oneDark,
                    EditorView.lineWrapping,
                    EditorView.contentAttributes.of({ "aria-label": "Your code" }),
                    EditorView.updateListener.of((update) => {
                        if (update.docChanged) change(update.state.doc.toString())
                    })
                ]
            })
        })

        return () => view.destroy()
    }, [ language ])

    return <div className='code-editor' ref={container} />
}

export default CodeEditor
