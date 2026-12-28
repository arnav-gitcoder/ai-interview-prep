// The content of the sample plan. The candidate is made up. It has the same shape as
// the answers of the API, and Backend/test/demo.test.js checks that it stays valid.

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

const TITLE = "Junior Full-Stack Developer"

const RENDER_QUESTION = {
    question: "Your task board in React feels slow when you type in the search box. How do you find the cause and fix it?",
    basedOn: "Task board project in the resume",
    intention: "Checks whether you measure before you change code, and whether you know what makes React render.",
    answer: "Start by recording a profile in React DevTools while you type, to see which components render and how long they take. A common cause is that the search text lives high in the tree, so every key press renders the whole board. Move the state closer to the input, wrap the task list in memo with stable props, or use useDeferredValue so that typing stays quick. For very long lists, render only the visible rows. Finish by measuring again, and say what improved."
}

const INDEX_QUESTION = {
    question: "A MongoDB query that lists a user's newest orders got slow as the collection grew. What do you do?",
    basedOn: "MongoDB in the job description",
    intention: "Checks whether you understand indexes and can read a query plan.",
    answer: "Run the query with explain() and look for a COLLSCAN, which means that MongoDB read every document. Then add a compound index on the fields of the filter and the sort, such as { userId: 1, createdAt: -1 }, so the results come out already sorted. Return only the fields you need, and limit the page size. Mention the cost: each index takes memory and slows writes a little."
}

const FEEDBACK_QUESTION = {
    question: "Tell me about a time when someone criticized your code. What did you do?",
    basedOn: "Code reviews in the job description",
    intention: "Shows how you deal with feedback and what you learn from it.",
    answer: "Choose one real review. Name the comment, and say what you first thought about it. Then explain what you asked, what you changed, and what you do differently since then. A good ending is a habit you kept, such as running a checklist before you ask for a review."
}

const DEADLINE_QUESTION = {
    question: "Describe a project where you ran out of time. How did you decide what to leave out?",
    basedOn: "Hackathon in the resume",
    intention: "Checks how you set priorities and talk to your team under pressure.",
    answer: "Set the scene in one or two sentences, with the deadline and your role. Explain how you sorted the work, for example by what the demo could not do without. Say who you agreed it with, what you dropped, and what the result was. End with what you would plan differently next time."
}

const QUIZ = [
    [ "React", "What happens when you call a state setter several times in one event handler?", [ "React usually groups the updates into one render", "React renders once for each call", "Only the first call has an effect", "React throws an error" ], "React batches state updates in the same event, so the component normally renders once with the final state." ],
    [ "React", "Why does React ask for a key on list items?", [ "To tell items apart between renders", "To sort the list", "To make the items focusable", "To encrypt the item data" ], "Keys let React match each item with its earlier version, so state stays with the right item when the list changes." ],
    [ "React", "When does the cleanup function of an effect run?", [ "Before the effect runs again and when the component is removed", "Only when the browser tab closes", "Before the first render", "After every state change in the app" ], "React cleans up the old effect before it runs the next one, and once more when the component is removed." ],
    [ "JavaScript", "What does Promise.all do when one of its promises rejects?", [ "It rejects with that error", "It waits, then returns the results that worked", "It tries the failed promise again", "It returns null for the failed one" ], "Promise.all rejects as soon as one promise does. Use Promise.allSettled if you want every outcome." ],
    [ "JavaScript", "What is the result of [1, 2, 3].map(String)?", [ "[\"1\", \"2\", \"3\"]", "\"123\"", "[1, 2, 3]", "[NaN, NaN, NaN]" ], "map calls String on each item and collects the results in a new array." ],
    [ "JavaScript", "Which comparison is true?", [ "Number.isNaN(NaN)", "NaN === NaN", "[] === []", "{} === {}" ], "NaN is not equal to itself, and two separate arrays or objects are never the same reference." ],
    [ "Node.js", "Why should a server avoid long calculations in a request handler?", [ "They block the event loop, so all other requests wait", "Node.js stops them after one second", "They can only run in the browser", "They use up the database connections" ], "JavaScript in Node.js runs on one main thread. A long calculation there delays every other request." ],
    [ "Node.js", "Where should a server keep its database password?", [ "In an environment variable outside the code", "In a constant in the repository", "In the browser's local storage", "In a comment in the README" ], "Environment variables keep secrets out of the code and its history, and each environment can use its own." ],
    [ "MongoDB", "Which index helps a query that filters by userId and sorts by createdAt?", [ "A compound index on userId, then createdAt", "An index on createdAt, then title", "A text index on userId", "No index can help a sorted query" ], "With the filter field first and the sort field second, MongoDB finds the user's documents already in order." ],
    [ "MongoDB", "What does a COLLSCAN in explain() tell you?", [ "MongoDB read every document in the collection", "MongoDB used the best index", "The collection is damaged", "The result came from a cache" ], "COLLSCAN means collection scan. On a large collection it is usually a sign of a missing index." ],
    [ "HTTP", "Which status code fits a request without a valid login?", [ "401", "404", "500", "301" ], "401 means that the request isn't authenticated. 403 fits a known user who isn't allowed to do this." ],
    [ "HTTP", "What makes a PUT request idempotent?", [ "Sending it twice has the same effect as sending it once", "It never changes data", "It is always encrypted", "It can't fail" ], "Idempotent means that repeating the request leaves the server in the same state, which makes retries safe." ]
]

export const demoPlan = {
    interviewReport: {
        _id: "demo",
        title: TITLE,
        matchScore: 73,
        matchCriteria: {
            skills: { rating: 3, reason: "React, Node.js and JavaScript are shown in two projects. The job also asks for TypeScript, which isn't mentioned." },
            experience: { rating: 2, reason: "One internship of three months is shown, and the job asks for about a year of practice." },
            projects: { rating: 4, reason: "The task board and the food-sharing app are both full-stack and close to the work described." },
            qualifications: { rating: 3, reason: "A computer engineering degree is in progress, which fits the junior level." }
        },
        technicalQuestions: [
            RENDER_QUESTION,
            {
                question: "How did you protect the login of your food-sharing app, and what would you improve today?",
                basedOn: "Food-sharing app in the resume",
                intention: "Checks whether you understand sessions, tokens and password storage in your own project.",
                answer: "Explain what your app really does, step by step: how passwords are hashed, where the session or token is kept, and how each request is checked. Good points to cover are a slow hash such as bcrypt, an httpOnly cookie in place of local storage, a limit on login attempts, and HTTPS. Then name one weakness you know about and how you would fix it."
            },
            INDEX_QUESTION,
            {
                question: "What does TypeScript add to a JavaScript project, and how would you introduce it step by step?",
                basedOn: "TypeScript in the job description",
                intention: "Checks how you approach a skill that your resume doesn't show.",
                answer: "TypeScript finds type mistakes before the code runs, and it makes editors better at completing and renaming code. To introduce it, let JavaScript and TypeScript files live side by side, convert small shared modules first, and turn on strict checks bit by bit. Be open that you are still learning it, and mention what you have already tried."
            },
            {
                question: "A teammate wants to put all the logic of an Express app into one file. What do you suggest?",
                basedOn: "Node.js and Express in the job description",
                intention: "Checks whether you can structure a server and explain why.",
                answer: "Suggest a small structure: routes that only map addresses, controllers that read the request and send the response, and services with the actual logic. Explain the gain: you can test the logic without a server, and two people can work without conflicts. Add that a very small app can stay simple, so the structure should grow with the code."
            }
        ],
        behavioralQuestions: [
            FEEDBACK_QUESTION,
            DEADLINE_QUESTION,
            {
                question: "Why do you want to work on both the frontend and the backend?",
                basedOn: "Full-stack role in the job description",
                intention: "Checks your motivation and whether you know what the role involves.",
                answer: "Link it to something you built, for example a feature you carried from the database to the screen. Say what you enjoyed about seeing the whole path. Be honest about which side you are stronger in, and what you want to learn in this job."
            }
        ],
        skillGaps: [
            { skill: "TypeScript", severity: "high" },
            { skill: "MongoDB indexes", severity: "medium" },
            { skill: "Automated testing", severity: "medium" },
            { skill: "Docker", severity: "low" }
        ],
        preparationPlan: [
            { day: 1, focus: "TypeScript basics", tasks: [ "Learn basic types, interfaces and union types", "Convert one small module of your task board" ] },
            { day: 2, focus: "React rendering", tasks: [ "Record a profile of your task board while you type", "Fix one needless render and note the time before and after" ] },
            { day: 3, focus: "MongoDB indexes", tasks: [ "Run explain() on three queries of your food-sharing app", "Add one compound index and compare the results" ] },
            { day: 4, focus: "Testing", tasks: [ "Write three tests for a service of your app", "Practice explaining what you would test first, and why" ] },
            { day: 5, focus: "Your stories", tasks: [ "Write down one story each about feedback, a deadline and a mistake", "Hold a mock interview and compare the score with your last one" ] }
        ],
        quizQuestions: QUIZ.map(([ topic, question, options, explanation ], index) => ({
            _id: `demo-quiz-${index}`, topic, question, options, correctIndex: 0, explanation
        }))
    },

    answers: [ {
        section: "technical",
        questionIndex: 0,
        answer: "I would open the React Profiler and type a few letters to see what renders. In my task board the search text was in the top component, so every key press rendered all the columns. I moved the state into the search component and wrapped the columns in memo. After that only the search box rendered.",
        feedback: {
            score: 78,
            criteria: {
                relevance: { rating: 4, comment: "You cover both parts of the question: finding the cause and fixing it." },
                substance: { rating: 3, comment: "Measuring first and moving the state are right, but the board must still get the text to filter the tasks." },
                detail: { rating: 2, comment: "You don't say how slow it was before and how fast it was after the change." },
                structure: { rating: 3, comment: "Cause, change and result follow each other clearly." }
            },
            strengths: [ "You start with a measurement and not with a guess.", "You use an example from your own project." ],
            improvements: [ "Add numbers, such as the render time before and after.", "Explain how the filter still reaches the list, for example with useDeferredValue." ]
        }
    } ],

    mockInterviews: [ {
        _id: "demo-interview",
        createdAt: daysAgo(1),
        settings: { type: "mixed", difficulty: "standard", focus: "all", secondsPerAnswer: 120 },
        nextStep: null,
        questions: [
            {
                section: "technical",
                question: RENDER_QUESTION.question,
                modelAnswer: RENDER_QUESTION.answer,
                answer: "First I measure with the Profiler in React DevTools. Then I check which component holds the search text. If it is the whole board, I move it down or use useDeferredValue, so typing stays quick while the list updates a moment later.",
                reply: "Thanks, that is a clear order.",
                followUp: "How would you show your team that the change really helped?",
                followUpAnswer: "I would compare two recordings with the same number of tasks, one before and one after, and put both in the pull request."
            },
            {
                section: "behavioral",
                question: FEEDBACK_QUESTION.question,
                modelAnswer: FEEDBACK_QUESTION.answer,
                answer: "In my internship a senior developer said that my function was too long and hard to test. At first I was a bit annoyed. Then I asked for an example, split it into three functions and wrote a test for each one.",
                reply: "Thank you for being open about that.",
                followUp: null,
                followUpAnswer: null
            },
            {
                section: "technical",
                question: INDEX_QUESTION.question,
                modelAnswer: INDEX_QUESTION.answer,
                answer: "I would add an index on the user field, because the query filters by user. I think that makes it faster.",
                reply: "I see.",
                followUp: "How would you check whether MongoDB uses your index?",
                followUpAnswer: "There is a function for that, explain I think. I haven't used it much yet."
            },
            {
                section: "behavioral",
                question: DEADLINE_QUESTION.question,
                modelAnswer: DEADLINE_QUESTION.answer,
                answer: "At a 24-hour hackathon we planned chat, maps and login for our food-sharing app. After ten hours only the login worked. I suggested that we keep the map, because the demo made no sense without it, and drop the chat. We agreed on it together, showed a working map and came third. Next time I would cut the list on day one.",
                reply: "That was easy to follow, thank you.",
                followUp: null,
                followUpAnswer: null
            }
        ],
        feedback: {
            score: 77,
            questions: [
                { relevance: 4, substance: 3, detail: 3, structure: 3, score: 83, comment: "A clear order, and your follow-up shows how to prove the result. Name memo and stable props too." },
                { relevance: 3, substance: 3, detail: 2, structure: 3, score: 70, comment: "An honest example with a real change. Add what you do differently since then." },
                { relevance: 3, substance: 2, detail: 2, structure: 3, score: 63, comment: "An index is right, but include the sort field in it, and practice reading explain()." },
                { relevance: 4, substance: 4, detail: 3, structure: 3, score: 90, comment: "A strong story with a decision, a reason and a result. Say briefly what your own role was." }
            ],
            strengths: [ "Your examples come from your own projects and sound real.", "You explain why you decided something, and not only what you did." ],
            improvements: [ "Learn how to read explain(), and how a compound index covers a filter and a sort.", "Finish each story with what you do differently now." ]
        }
    } ],

    challenges: [ {
        _id: "demo-code",
        createdAt: daysAgo(2),
        language: "javascript",
        difficulty: "medium",
        title: "Merge overlapping bookings",
        statement: "A meeting room has a list of bookings. Each booking is a pair [start, end] of whole hours, with start before end. The list is in no particular order.\n\nWrite a function that joins all bookings that overlap or touch, and returns the joined bookings sorted by start.",
        examples: [
            { input: "[[9, 11], [10, 12], [14, 15]]", output: "[[9, 12], [14, 15]]", explanation: "The first two bookings overlap between 10 and 11." },
            { input: "[[13, 14], [8, 9], [9, 10]]", output: "[[8, 10], [13, 14]]", explanation: "8 to 9 and 9 to 10 touch, so they become one." }
        ],
        constraints: [ "The list has 0 to 10,000 bookings.", "Hours are whole numbers from 0 to 1,000,000." ],
        starterCode: "function mergeBookings(bookings) {\n    // Your code here\n}\n",
        code: "function mergeBookings(bookings) {\n    bookings.sort((a, b) => a[0] - b[0]);\n    const result = [bookings[0]];\n\n    for (let i = 1; i < bookings.length; i++) {\n        const last = result[result.length - 1];\n\n        if (bookings[i][0] <= last[1]) {\n            last[1] = Math.max(last[1], bookings[i][1]);\n        } else {\n            result.push(bookings[i]);\n        }\n    }\n\n    return result;\n}\n",
        solution: "function mergeBookings(bookings) {\n    const sorted = [...bookings].sort((a, b) => a[0] - b[0]);\n    const merged = [];\n\n    for (const [start, end] of sorted) {\n        const last = merged.at(-1);\n\n        if (last && start <= last[1]) {\n            last[1] = Math.max(last[1], end);\n        } else {\n            merged.push([start, end]);\n        }\n    }\n\n    return merged;\n}\n",
        approach: "Sort the bookings by their start. Then each booking can only overlap the last joined one, so one pass is enough. Sorting takes O(n log n) time, and the result needs O(n) memory.",
        feedback: {
            score: 89,
            criteria: {
                correctness: { rating: 4, comment: "Both examples give the right output, also when bookings only touch." },
                edgeCases: { rating: 2, comment: "An empty list returns [undefined], and it should return []." },
                efficiency: { rating: 4, comment: "Sorting once and joining in one pass suits 10,000 bookings well." },
                readability: { rating: 3, comment: "The names are clear, but the function also changes the list it was given." }
            },
            strengths: [ "Sorting first makes the rest simple.", "Math.max handles a booking that lies inside another one." ],
            improvements: [ "Start with an empty result, so an empty list works.", "Copy the list and the pairs before you change them, so the caller's data stays the same." ]
        }
    } ]
}

const score = (kind, value, days) => ({ id: `demo-${kind}-${days}`, kind, score: value, date: daysAgo(days), reportId: "demo", title: TITLE })

export const demoProgress = {
    scores: [
        score("quiz", 50, 13),
        score("interview", 54, 12),
        score("quiz", 60, 10),
        score("coding", 68, 8),
        score("interview", 66, 6),
        score("quiz", 70, 4),
        score("coding", 89, 2),
        score("interview", 77, 1),
        score("quiz", 80, 0)
    ],
    // The answers of the four quiz rounds above
    topics: [
        { topic: "MongoDB", correct: 3, total: 8 },
        { topic: "HTTP", correct: 4, total: 7 },
        { topic: "JavaScript", correct: 6, total: 9 },
        { topic: "Node.js", correct: 4, total: 6 },
        { topic: "React", correct: 9, total: 10 }
    ],
    answerCount: 14,
    criteria: { relevance: 3.4, substance: 2.9, detail: 2.2, structure: 2.9 }
}
