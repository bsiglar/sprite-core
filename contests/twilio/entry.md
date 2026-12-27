# Twilio Voice AI Hackathon

[Event](https://twilio.devpost.com/) · [Rules](https://twilio.devpost.com/rules) · due January 25, 2027, 8:00 PM Eastern · track 1, the voice AI agent

> **Draft.** The call feature isn't built yet. The text below describes it as planned in [plan.md](plan.md), so that it can be pasted when it works. Check every sentence against the finished feature before submitting, and cut what isn't true.

## Name and tagline

**OpenComs**: call the AI agent on your own computer, and approve its work with a PIN.

## Description

**Who it's for.** People who give an AI agent real work and then leave the desk. Our example runs a small repair shop: hands dirty, no laptop near, a parts order waiting.

**The problem.** The agent works alone until it needs a yes. Then it waits, and so does the order. Reading a request and typing an answer needs a screen and free hands.

**What it does.** Call a number from any phone and talk to your agent. Ask what it is doing. Cut in when you've heard enough. When it wants to act, it reads out exactly what it will do. Say "make it sixteen" and it reads out the new order. Nothing happens until you enter your PIN for that request. Then it does the job and tells you how it went.

**What's different.** This isn't a new bot behind a phone number. It's the agent you already use, with its own tools and files, on your computer. A spoken "yes" is never enough, because a voice in the room or a misheard word could say it.

**How we use Twilio.** Twilio Voice answers the call. Conversation Relay turns speech into text and our text into speech. It connects to our server over a WebSocket:

- Each finished sentence goes to Twilio while the agent is still writing the rest, so you hear the start early.
- When you cut in, Twilio stops the voice and tells us how much was spoken. The agent knows what you didn't hear.
- PIN digits arrive as key presses, apart from speech. They never reach the AI model.
- Every connection is checked for Twilio's signature.

**How it's built.** The call server is a TypeScript module in the OpenComs program that runs on your computer. It uses the same agent interface as our Android phone and Wear OS watch apps. We use Conversation Relay directly because the program already keeps conversations and approvals. The number for judges runs the same call server with a demo agent and made-up data.

**What's next.** The agent calls you when it needs an answer.

## What changed since December 1, 2026

OpenComs was written from scratch starting December 19, 2026, after an earlier watch prototype. For this contest we added phone calls: the Twilio connection, answers spoken while they are being written, cutting in, and approval by PIN.

## For judges: a two-minute test

Goes into the form with the number and the demo PIN. The data is made up, nothing is really ordered, and each call starts fresh.

| | Do this | What should happen |
|---|---|---|
| 1 | Call and enter the demo PIN | It greets you and says it's a demo |
| 2 | "What's happening with the brake pads?" | It starts comparing three suppliers |
| 3 | Cut in: "Just tell me the fastest." | It stops, then names one supplier |
| 4 | "Order twelve from them." | It reads out the whole order and asks for the PIN |
| 5 | Say "yes", without the PIN | It doesn't order, and says it needs the PIN |
| 6 | "Make it sixteen." | It reads out the new order and asks again |
| 7 | Enter the demo PIN | It places the pretend order and says so |
| 8 | "What did you order?" | Sixteen, and from whom |

Also try a wrong PIN, silence, or a question it can't answer. Press * to turn a request down.

## What to submit

- [ ] Public repository with the MIT license showing in GitHub's About section
- [ ] The text above, without the draft note
- [ ] [Video](video.md) under 3 minutes, public on YouTube, in English or with English subtitles
- [ ] The phone number and demo PIN, in the form and not in this repository
- [ ] The number works, free for judges, through February 16. [Judges may also decide](https://twilio.devpost.com/details/faqs) from the video, text and code alone.
- [ ] Optional: the drawing from plan.md as the architecture write-up

## How it scores

Five criteria count equally. What each needs from us:

| Criterion | What has to be true on January 25 |
|---|---|
| Technological implementation | Streaming, cutting in and waiting time work on a real call. Put measured times in the text, never estimates. |
| Design | Short sentences, no dead air, a clear way back from every error |
| Potential impact | One person with one problem, the same in text, video and test |
| Innovation/idea | The changed order that needs a new PIN |
| Presentation | One uncut call that starts in the first 15 seconds |

Past winners we looked at mostly do one clear job for one kind of person: [calling suppliers about delayed parts](https://elevenlabs.io/blog/announcing-the-winners-of-the-elevenlabs-worldwide-hackathon), [guiding technicians hands-free](https://vapi.ai/blog/meet-the-winners-of-the-vapi-build-challenge-2025), [helping doctors and patients across languages](https://dev.to/devteam/congrats-to-the-twilio-challenge-winners-2b1n). That is why this entry follows one order and doesn't list everything OpenComs does.
