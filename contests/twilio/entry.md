# Twilio Voice AI Hackathon

[Event](https://twilio.devpost.com/) · [Rules](https://twilio.devpost.com/rules) · due January 25, 2027, 8:00 PM Eastern · track 1, the voice AI agent

> **Draft.** It describes calls as planned in [plan.md](plan.md). They aren't built yet. Check every sentence against the finished feature before submitting.

## Name and tagline

**OpenComs**: call the AI agents that work on your own computer.

## Description

**The problem.** AI agents can work for an hour on their own. Then one of them stops to ask a question, and waits until you are back at your desk. Without the right app and a data connection, you can't reach it at all.

**What it does.** You call a number and talk to your own agent, the one that runs on your computer and knows your work. You can interrupt it. When it wants to do something real, it reads out exactly what, and only does it after you enter your PIN.

**How we use Twilio.** Twilio answers the call. Conversation Relay turns speech into text and our text into speech, with an ElevenLabs voice. OpenComs passes each sentence to the agent and sends the answer back while the agent is still writing it, so you hear the start early. When you interrupt, Twilio tells us how much you heard, and the agent is stopped.

**How it's built.** The call part is a TypeScript module in the OpenComs program that runs on your computer. It uses the same interface as the phone and watch apps, so an agent that works there works on a call. Every request from Twilio is checked for its signature.

**What's next.** The agent calls you when a job is stuck and it needs an answer.

## What changed since December 1, 2026

OpenComs was written from scratch starting December 19, 2026, after an earlier watch prototype. For this contest we added phone calls: the Twilio connection, answers spoken while they are being written, interruption, and approval by PIN.

## What to submit

- [ ] Public repository with a license file (MIT, already there)
- [ ] The text above
- [ ] Video under 3 minutes that shows one live call from start to finish
- [ ] The phone number, entered in the form and not in this repository
- [ ] A line for judges: what to say first, and the demo PIN
- [ ] Optional: a drawing of how it works

Judges score five things equally: technical work, design, impact, idea and presentation. They ask about interruptions, waiting time and how natural the call feels, so the video should show an interruption without cuts.
