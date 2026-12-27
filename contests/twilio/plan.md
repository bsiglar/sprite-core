# Plan: call your agents

A phone number that reaches an agent through OpenComs, for the [Twilio entry](entry.md) and as a real feature. Nothing here is built yet. Checked against the code and Twilio's docs on December 27, 2026.

```
any phone ── Twilio (speech to text, text to speech) ── call server ── adapter ── agent
                                                            └── PIN check
```

## How a call works

1. Twilio sends a POST to the call server's `https://` address. The answer is `<Connect><ConversationRelay>` with a `wss://` address.
2. Twilio opens the WebSocket and sends `setup`, then what the caller said as `prompt`. `last: true` means they finished.
3. The call server hands it to an adapter as an `AgentTurn` (`packages/bridge/src/adapters/types.ts`), with its own `thread` for each call.
4. Text comes back through `onText`. It can hold emotion markers and inbox blocks, so it goes through `MailStream` and `SentenceStream` first, as in `bridge.ts`. Each sentence goes out as `{"type":"text","token":"...","last":false}`, the final one with `last: true`.
5. On `interrupt`, Twilio has already stopped the voice. `utteranceUntilInterrupt` says how much was spoken.
6. To hang up, the server sends `end`. If the socket just drops, the call ends as failed.

Twilio's pages: [messages](https://www.twilio.com/docs/voice/conversationrelay/websocket-messages), [settings](https://www.twilio.com/docs/voice/twiml/connect/conversationrelay), [advice](https://www.twilio.com/docs/voice/conversationrelay/best-practices).

### Settings that aren't the default

| Setting | Value | Why |
|---|---|---|
| `dtmfDetection` | `true` | Off by default. Without it no PIN arrives. |
| `ignoreBackchannel` | `true` | "Okay" and "yeah" don't stop the agent |
| `echoPromptFiltering` | `true` | On a speakerphone the agent doesn't hear itself |
| `applicationReconnect` | `true` | A short drop doesn't end the call. The server restores the state by `sessionId`. |

Try `turnDetection` and `interruptSensitivity` on real calls. Twilio doesn't notice a caller who says nothing, so the call server needs its own silence timer.

### Cutting in

- **While it answers:** stop the turn through its `signal` when the next `prompt` arrives.
- **While an approved action runs:** don't stop it. Aborting ends Claude Code's process in the middle of its work. Hold the caller's words until it's done.
- **What was heard:** agents that get `history` each turn get the shortened answer. Claude Code, Codex and Copilot keep their own session, so tell them with the next message: "The person heard only up to ...".

## What the code has and lacks

| Need | Today |
|---|---|
| Answers in pieces | Claude Code, Codex and Copilot (over ACP) call `onText`. The ChatGPT and OpenAI-style adapters return whole answers. |
| Asking before acting | Claude Code, Codex and Copilot use `askFirst`. The OpenAI-style adapter has no tools and can't ask. Grok never asks. |
| Who gets the question | `bridge.ts` sets one `askFirst` per adapter, and it always goes to the phone app. It doesn't say which conversation asked. |
| Without a paired phone | `ApprovalDesk` answers "nobody", so the action is refused |
| Spoken style | The bridge's instructions are for watch and phone. Calls need their own: short, no markdown, numbers as words. |
| A public address | `tunnel.ts` gives a new one at every start, runs only with `--tunnel`, and doesn't work with "Start with the computer" |

So calls get **their own adapter instance**, with `askFirst` going to the call and `mode` fixed to `ask`. Only agents that can ask are offered. Rules the person saved in the agent's own settings (`permissions.allow`) still let it act without a question; the app has to say so.

## Two ways to run it

| | Your own number | The number for judges |
|---|---|---|
| Runs | Inside the bridge on your computer | On a computer that is always on, with a fixed address |
| Reaches | One agent you choose | A demo agent with made-up data, fresh for each call |
| Model | Your agent's | An API key with a spending limit, never a personal plan |
| Twilio account | Yours | The project's |
| Actions | After your PIN | Pretend only, after the demo PIN |

With your own number, the bridge gives Twilio the new address at each start. That needs a Twilio key on your computer, stored like the other keys in `~/.opencoms`.

The demo agent is a new adapter: a streaming model with two tools, "look at the order" and "send the order". The second calls `askFirst`.

## Approval by PIN

1. The agent asks through `askFirst`. The call server, not the model, reads out `title`, `summary` and `text`.
2. It is read with `interruptible: false`. By default Twilio reports no keys while the agent speaks, so digits count only after the whole request was read.
3. The PIN approves that one request. `*` refuses it. Speech never approves.
4. If the caller asks for a change, the open request is refused and the words go to the agent, which asks again with the new text. This new request needs a new PIN.
5. A request too long to read out in about 30 seconds can't be approved by phone. The agent says to use the app.
6. Hanging up, or two minutes without an answer, means no.

## Steps

1. **A call that works** (by January 10). Call server, signature check, PIN at the start, demo agent, answers in pieces.
2. **Safe approvals** (by January 13). The list above. The entry depends on this most.
3. **A call that feels good** (by January 17). Cutting in, a short sound after a second of silence (`play`, from a public address), silence timer, clear words for errors. Log the time from `prompt` to the first sentence.
4. **The number for judges** (by January 17). Limits, a check that tells us when it's down, on through February 16.
5. **Your own number** (by January 20). Address update, one agent that can ask.
6. **[Video](video.md) and entry** (filming by January 20, sent by January 24).

If time runs short, drop step 5 and cut the sentences in the entry that say "the agent you already use" and "on your computer". The contest is for what works.

## Twilio account

- Upgrade it. [Trial accounts don't include Conversation Relay](https://twilio.devpost.com/rules).
- [Request the $25 code](https://twilio.devpost.com/resources) before January 22, 3:00 PM Eastern. It takes about 3 business days, and requests pause until January 4, so ask now.
- Accept the AI/ML terms under Voice > Settings > Privacy & Security ([onboarding](https://www.twilio.com/docs/voice/conversationrelay/onboarding)). It is one of the required steps.
- Set the number's Voice URL to the call server.

## Safety

- **The PIN comes first.** An agent can read files in its folder without asking, so on your own number nobody talks to it before the PIN. Caller ID can be faked and unlocks nothing.
- Lock after five wrong PINs, across calls and not only within one. The demo number is the exception, or one caller could lock out the judges: there, a wrong PIN only ends the call.
- Check `X-Twilio-Signature` on the POST and on the WebSocket handshake. The WebSocket one is signed over the exact `wss://` address from the TwiML, [as one developer found](https://dev.classmethod.jp/en/articles/twilio-conversationrelay-websocket-signature-verification/); Twilio's docs don't spell it out. Behind a tunnel, use the public address, not the local one.
- Never log digits, and never pass them to the model.
- A call is not end-to-end encrypted: Twilio hears both sides. The app has to say so before someone turns it on.
- Limits in the call server: minutes per call, minutes per day, calls at once. Twilio's usage triggers only send a notice, they don't stop spending.
- Tests use a fake Twilio, so they need no account and cost nothing. Cover: bad signature, wrong PIN, a changed request, digits during speech, hanging up during a request.

## Costs

[US prices](https://www.twilio.com/en-us/voice/pricing/us) read on December 26, 2026:

| | |
|---|---|
| Local number | $1.15 a month |
| Incoming call | $0.0085 a minute |
| Conversation Relay | $0.07 a minute |
| Together | about $0.08 a minute |

Twilio's price pages don't say if the voice is included. The contest's FAQ says $25 covers [roughly 300+ minutes](https://twilio.devpost.com/details/faqs). That fits $0.08 a minute with the voice included, but it isn't proof. If the voice is billed at the top rate ($0.013 per 100 characters) and the agent talks half the time, we estimate $0.14.

| Use (estimate) | Minutes | Cost |
|---|---|---|
| Building and filming | 150 | $12 to $21, before the $25 credit |
| Judging, February 4 to 16, at the limit we set | 200 | $16 to $27 |
| Number for two months | | $2.30, or less: the FAQ says the first month is free |

Without the credit that is an estimated $30 to $50, plus the demo agent's model and its host. The minutes are guesses; the limits keep judging inside them. The credit ends on January 25, so it doesn't cover judging.

## Still open

- Where the judges' number runs, and which model answers.
- Whether the voice costs extra. One test call will show it.
- Whether a key press during speech also sends `interrupt`. The docs name only speech.
- Whether to build "the agent calls you" for this contest. It fits the problem better than calling in, and [the contest allows it](https://twilio.devpost.com/details/faqs). It needs outgoing calls and stricter limits. Decide after step 3.
