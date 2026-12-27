# Plan: call your agents

A phone number that reaches an agent through OpenComs, for the [Twilio entry](entry.md) and as a real feature. Nothing here is built yet.

```
any phone ── Twilio (speech to text, text to speech) ── call server ── adapter ── agent
```

## How a call works

1. Twilio asks the call server what to do. It answers with `<Connect><ConversationRelay>` and a `wss://` address.
2. Twilio sends what the caller said as text (`prompt`, with `last: true` when they finish).
3. The call server passes it to an adapter as an `AgentTurn`, the same interface the bridge uses (`packages/bridge/src/adapters/types.ts`).
4. The answer goes back in pieces from `onText`, so speech starts before the agent is done.
5. On `interrupt`, the turn is aborted through its `signal`, and the history keeps only what the caller heard.

Message details: [Twilio's list](https://www.twilio.com/docs/voice/conversationrelay/websocket-messages).

## Two ways to run it

| | Your own number | The number for judges |
|---|---|---|
| Runs | Inside the bridge on your computer | On a computer that is always on |
| Reaches | Your linked agents | One demo agent with made-up data |
| Twilio account | Yours | The project's |
| Actions | Allowed after your PIN | Pretend only, nothing is sent or changed |

The bridge has no public address, and its free tunnel gets a new one at every start (`tunnel.ts`). So at each start it has to tell Twilio the new address.

## Steps

1. **A call that works.** Call server, signature check, one agent, answers in pieces. The OpenAI-style adapter returns whole answers today, so it needs streaming for this.
2. **A call that feels good.** Interrupting, a short sound while the agent thinks, short spoken answers without markdown, clear words when something fails.
3. **Safe approvals.** The agent reads out the request, the caller enters a PIN on the keypad.
4. **The number for judges.** Demo agent, limits, always on through February 16.
5. **Video and entry.**

Aim for a working call by January 10, the judges' number by January 17, and filming by January 20.

## Safety

- Caller ID can be faked. It never unlocks anything; the PIN does, with a lock after a few wrong tries.
- Reject every request without a valid `X-Twilio-Signature`.
- A call is not end-to-end encrypted: Twilio hears both sides. The app has to say so before someone turns it on.
- Limits in the call server: minutes per call, minutes per day, calls at once. Twilio's usage triggers only send a notice, they don't stop spending.
- Tests use a fake Twilio, so they need no account and cost nothing.

## Costs

[US prices](https://www.twilio.com/en-us/voice/pricing/us) read on December 26, 2026:

| | |
|---|---|
| Local number | $1.15 a month |
| Incoming call | $0.0085 a minute |
| Conversation Relay | $0.07 a minute |
| Together | about $0.08 a minute |

Twilio's page doesn't say if the voice is included. If it is billed at the top rate ($0.013 per 100 characters) and the agent talks half the time, a minute costs about $0.14.

| Use | Minutes | Cost |
|---|---|---|
| Building and filming | 150 | $12 to $21, before the $25 contest credit |
| Judging, February 4 to 16, at the limit we set | 200 | $16 to $27 |
| Number for two months | | $2.30 |

Without the credit that is $30 to $50, plus what the demo agent's model costs. The minutes are guesses; the limits make sure judging can't go past them. The $25 credit has to be requested by January 22 at 3:00 PM Eastern and ends on January 25, so it doesn't cover judging. The contest rules say Conversation Relay isn't available on trial accounts, so the account has to be a paid one.

## Still open

- Where the judges' number runs, and which model answers.
- Whether speech is billed on top of Conversation Relay. One test call will show it.
