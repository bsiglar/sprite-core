# Answers to likely questions

Facts to answer from, checked against the code and docs on December 26, 2026. Check them again before a launch. On Hacker News, use the facts and write the reply yourself: generated text isn't allowed there.

**What can the relay see?**
It passes messages between phone and computer and can't read them: they're encrypted with X25519 and XChaCha20-Poly1305. It does see that a pairing exists, when it's used, and the phone's name. Messages to an agent connected through a connector (MCP) are the exception, because the relay has to hand them over in plain text. So is an answer that you choose to report. Details: [packages/relay/README.md](../../packages/relay/README.md).

**Can I run my own relay?**
Yes, on Cloudflare, Fly.io, a server with Docker, or your own computer.

**Do you get my passwords or keys?**
No. You sign in on each company's own page. Keys stay on your computer or in the phone's keystore.

**Is it allowed to use my Claude or ChatGPT plan this way?**
OpenComs uses only the ways each company allows, such as its own unmodified command line tool. Gemini and Microsoft Copilot plans can't be linked for that reason. The list and the sources: [docs/subscriptions.md](../../docs/subscriptions.md).

**Can an agent do something without asking me?**
That depends on the agent and the mode you choose for it. Grok's tool can't ask first, so OpenComs refuses its commands and file changes until you switch them on. After that it acts without asking.

**Does my computer have to be on?**
Yes, for the agents that run there: Claude, ChatGPT and Grok. Models reached with a key on the phone work without it.

**Which watches does it work on?**
It's built for Wear OS 3 and newer. So far it has only been tried on Galaxy watches.

**iPhone and Apple Watch?**
Not yet.

**Did an AI write this?**
AI agents did much of the work, and the repository says how they're told to work: [AGENTS.md](../../AGENTS.md).

**What does it cost?**
OpenComs is open source under the MIT license. You pay for your own AI plans, as you do today.
