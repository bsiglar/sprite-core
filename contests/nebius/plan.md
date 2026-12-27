# Plan: Second look

For the [Nebius entry](entry.md). Nothing here is built yet. Why this idea: [ideas.md](ideas.md).

```
agent asks ── bridge ──┬── phone, watch: the request, at once
                       └── Token Factory: 3 models ── bridge ── phone, watch: what they flag
```

## How it works

1. An agent asks for an OK. The request goes to phone and watch as it does today, without waiting.
2. The bridge sends the request and your last message to three models at once. Known kinds of keys and passwords are cut out first. Nemotron also gets a photo, if you sent one.
3. Each model returns fixed JSON: flag or not, one short sentence, and the words in the request it means.
4. The bridge drops a flag whose quoted words aren't in the request.
5. The watch shows one line, the phone shows what each model said.

| Result | On the watch (made-up example) |
|---|---|
| All flag it | "3 of 3 flag this: deletes the backups folder. You asked to clear the cache." |
| Some do | "They disagree. 1 of 3: sends a file to another server." |
| None do | "Nothing flagged. Read it yourself." |
| Error or 10 seconds | "No second look." |

## Rules

- It never presses Allow or Deny, never delays the buttons, and never says "safe".
- Off until you turn it on. It sends the request and your message to Nebius.
- A request can contain text that tries to fool the models. They get it as data and have no tools. It can still work, so the full request stays on screen.
- Tests use a fake server: no key, no cost.

## Files

| Step | Files |
|---|---|
| **1. Test the models first** | New `packages/bridge/src/second-look.ts` (call, JSON, quote check, cutting out keys) and `packages/bridge/test/second-look.test.ts`. New `packages/bridge/eval/`: 40 made-up requests, half with something to flag, and a script that compares one model with three |
| **2. The message**, in its own pull request | Optional `look` on a request in `approvals.state`: `SPEC.md`, `packages/protocol/src/types.ts`, `schema/envelope.schema.json`, `fixtures/valid/`, `apps/android/protocol/.../Protocol.kt` |
| **3. Bridge** | `approvals.ts`: start the look in `ask()`, add the result to `state()`, leave `seen` as it is. `adapters/types.ts`: your last message and photo in `ActionRequest`. `claude-code.ts`, `codex.ts`, `acp.ts`: fill them in. `config.ts` and `cli.ts`: `npx opencoms second-look on`, with the key from `NEBIUS_API_KEY` or typed in and kept in `~/.opencoms/config.json` |
| **4. Phone and watch** | `ApprovalScreens.kt`, `Approvals.kt`, `ApprovalPage.kt` and their tests |
| **5. For judges** | `cli.ts`: `npx opencoms second-look demo` runs made-up requests in the terminal with only a Nebius key. `adapters/fake.ts`: the echo agent sends a practice request, so the apps can be tried without an AI plan. `packages/bridge/README.md` |

Not in the first version: OpenClaw's requests (they come through `openclaw-approvals.ts`) and Nebius as an agent to chat with. So it needs no new badge or logo.

**After step 1:** if three models are no better than one, use one, publish that, and rewrite the entry around it.

## Dates

Twilio is due January 25, so most of this comes after it.

| By | Done |
|---|---|
| January 15 | Step 1 |
| February 7 | Steps 2 and 3 |
| February 21 | Steps 4 and 5 |
| March 1 | Someone new has tried it; video filmed |
| March 8 | Submitted, three days early |
| April 9, 4:00 PM Eastern | Judging ends. Keep it working and free to try until then |

## Models and cost

Per million tokens on Token Factory:

| Model | In | Out |
|---|---|---|
| `nvidia/Nemotron-3.5-Super-VL` | [$0.30](https://nebius.com/models/nvidia/Nemotron-3.5-Super-VL) | $0.90 |
| `zai-org/GLM-5.3-Flash` | [$0.15](https://nebius.com/services/token-factory/models/glm-models-inference) | $0.50 |
| `openai/gpt-oss-120b` | [$0.15](https://nebius.com/services/token-factory/models/openai-gpt-oss) | [$0.60](https://www.requesty.ai/models/nebius) (from a reseller's list) |

If each model reads 1,500 tokens and writes 800, one look costs about **$0.0025**, so 1,000 cost $2.50. The longest request (20,000 characters, about 6,500 tokens with the instructions) costs about $0.006. The token counts are guesses, and a photo adds to them.

The [Resources page](https://nebiusaibuilderhackathon.devpost.com/resources) says members of the Nebius Builder Program get $25 in Token Factory credits.

## Not confirmed

- The exact model names. `GET https://api.tokenfactory.nebius.com/v1/models` with a key will show them.
- That all three follow a [JSON schema](https://docs.tokenfactory.nebius.com/ai-models-inference/json) well, and how fast they are.
- The picture formats and sizes Token Factory takes.
- That the NVIDIA judges find this use of Nemotron "meaningful". Most requests have no photo.
- How long Nebius keeps text. It [keeps it by default](https://docs.tokenfactory.nebius.com/legal/legal-quick-guide) to speed up its service, not to train models. Zero Data Retention in the account turns that off. The app has to say this.
