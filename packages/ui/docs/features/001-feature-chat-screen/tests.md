# 001-feature-chat-screen: design tests

## T1. A sent message gets the agent's reply (D27, D30, D56, D59, D86, D96)

**Arrange:** Project `demo` has feature `001-greeting-banner-text` with an empty chat, and its chat session is connected. The chat runs on the scripted test engine, set to answer the message "Hello" with "Got it: **Hello**".
**Act:** On `/p/demo/001-greeting-banner-text`, read the chat transcript. Type "Hello" in Message and press Enter. Then reload the page.
**Assert:** Before sending, the transcript reads "Describe the feature: As a <who>, when I <where>, I want <what>, so that <why>." After sending, it shows the user message "Hello" (exactly, with nothing before it), then the agent message "Got it: Hello", with "Hello" in bold. The "Describe the feature:" line is gone and no "Stop" button shows. After the reload, the transcript shows the same two messages in the same order.

## T2. Stop ends the turn, and a queued message is answered next (D27, D42, D65, D78, D89)

**Arrange:** Project `demo` has feature `001-greeting-banner-text` with an empty chat, and its chat session is connected. The chat runs on the scripted test engine, set to answer "Write a long answer" by writing "Part one." and then keeping the turn open until it is stopped, and to answer "Then say done" with "Done.".
**Act:** On `/p/demo/001-greeting-banner-text`, type "Write a long answer" in Message and press Enter. When "Part one." shows, type "Then say done" in Message and press Enter. Then press "Stop".
**Assert:** After the second send, the user message "Then say done" shows with "Queued until the agent reads it", and "Stop" shows next to "Send". After Stop, the agent message "Part one." shows "Stopped before finishing". Below "Then say done", which no longer shows "Queued until the agent reads it", the agent message "Done." appears, and then no "Stop" button shows.
