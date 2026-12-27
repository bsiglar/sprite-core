# Nebius AI Builder Hackathon

[Event](https://nebiusaibuilderhackathon.devpost.com/) · [Rules](https://nebiusaibuilderhackathon.devpost.com/rules) · due March 11, 2027, 3:00 PM Eastern

> **Draft.** The Nebius part isn't built yet. Check every sentence against the finished feature before submitting.

## Name and tagline

**OpenComs**: open models on your wrist, next to the agents you already use.

## Description

**The problem.** AI agents do real work now, but they live in a window on your desk, and each company has its own app. Open models are hard to reach away from the desk, above all from a watch.

**What it does.** OpenComs gives every agent one place on your phone and watch. Hold to talk, let go, and the answer comes back as voice and text. An agent can message you when a job is done. With a Nebius key, open models become agents like any other: ask one from your wrist, or send it a photo from your phone.

**How we use Nebius.** The OpenComs program on your computer calls Nebius Token Factory directly, with your own key. You add the key and choose the model on the phone.

**How it's built.** Kotlin and Compose on phone and watch, TypeScript for the computer program and the relay, one shared message format. Messages between phone and computer are encrypted, so the relay can't read them. MIT license.

## What changed since December 18, 2026

OpenComs was written from scratch starting December 19, 2026, after an earlier watch prototype. For this contest we added Nebius Token Factory as a provider, with a choice of open models.

## What to build

- [ ] A Nebius agent on top of `OpenAICompatAdapter` (`packages/bridge/src/adapters/openai-compat.ts`). The service [speaks OpenAI's format](https://docs.tokenfactory.nebius.com/api-reference/introduction). It has to be called directly, not through OpenRouter.
- [ ] Its key page on the phone, badge and tests ("To add an agent" in `AGENTS.md`)
- [ ] Something only this makes possible. "Quality of the idea" is a quarter of the score, and a provider in a list won't win it. First idea: the same question to several open models at once, and one short answer on the watch that says where they disagree.
- [ ] Check whether Token Factory has Nemotron 3.5 Super VL. Photo questions with it could also win the NVIDIA award.

## What to submit

- [ ] Public repository with an OSI license and setup steps
- [ ] The text above
- [ ] Video under 3 minutes, showing an answer from a Nebius model
- [ ] A way to try it: test build or clear steps to run it
- [ ] Answers to their questions about using Nebius
