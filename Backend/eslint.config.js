const js = require("@eslint/js")
const globals = require("globals")

module.exports = [
    js.configs.recommended,
    {
        files: [ "**/*.js" ],
        languageOptions: {
            sourceType: "commonjs",
            globals: globals.node
        }
    },
    {
        // This test also contains code that runs inside the browser.
        files: [ "test/e2e/*.js" ],
        languageOptions: {
            globals: globals.browser
        }
    }
]
