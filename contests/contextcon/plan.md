# Plan: notes your agents share

For the [ContextCon entry](entry.md). Nothing here is built yet.

## Recommendation

**Go, if the organizer says yes by January 6. Otherwise no-go.** The smallest version changes only the bridge, so it needs no new app version or message type. A win is possible but not likely, and the feature is useful without one.

If time gets short, Twilio comes first. Its rules allow existing software, and its working call (January 10) and filming (January 20) sit around these dates.

## What Meko offers

Read on December 27, 2026, partly from stored copies of the pages.

| | On your own computer | Meko Cloud |
|---|---|---|
| Runs on | Linux, or macOS 14+ on Apple Silicon. [Not Windows](https://github.com/yugabyte/meko). | Their servers |
| Account | None | Sign-up, no card for the free plan |
| Address | `http://127.0.0.1:7777/mcp` | `https://mcp.mekodata.ai/mcp` |
| Key | From `meko token` | [API key](https://docs.mekodata.ai/use-meko/api-keys/) as a bearer token. It opens all datapacks and lasts a year. |
| Stored in | `~/.meko`, SQLite | YugabyteDB |
| Price | Free, Apache 2.0 | [Free plan](https://mekodata.ai/pricing/): 500 searches of each kind and 500 conversation turns, which don't renew. Then $25 a month. |

Both have [the tools](https://docs.mekodata.ai/reference/mcp-server/) we need. Everything lives in a datapack, a separate workspace.

We build for the one on your own computer, with the address as a setting so Meko Cloud works too. If the organizer requires Meko Cloud, the demo uses that with made-up data.

## Smallest version

```
"remember ..." ── bridge ── memory_add
any message    ── bridge ── context_search ── message + notes ── any agent
"forget ..."   ── bridge ── memory_search ── "Delete this?" on the phone ── delete
```

1. **Turn on:** `npx opencoms memory on`, on the computer. It makes a datapack only for OpenComs.
2. **Remember:** a message that starts with "remember" is saved word for word with `memory_add`, under that agent's id.
3. **Use:** before a message goes to an agent, `context_search` looks for notes and files. Up to 5 go in front of the message, marked as notes and not instructions. After 1 second without an answer, the message goes without them.
4. **Show:** the bridge adds a list below the reply. It says which notes the agent was given, because the bridge can't know which ones it used.
5. **Forget:** the bridge finds the note and asks with the existing `ask` message. Only after "Delete" does it remove anything.
6. **Trace:** turns that saved or were given a note are stored with `conversation_add_message`, after the other calls, so Meko ties the note to the right turn.

Notes go into `text`, not `system`: Claude's session starts again when `system` changes (`claude-code.ts`).

Left out: a memory screen on the phone, notes that agents save by themselves, sharing between people, artifacts, Meko's learnings and Postgres access. Promoting a learning can't be undone through MCP. If there is time, add artifacts first: save a file an agent made, so another agent can get it.

## Files

| File | Change |
|---|---|
| `packages/bridge/src/memory.ts` | New: the Meko client, remember, find, forget |
| `packages/bridge/src/bridge.ts` | `onUserMessage`: notes in, list out |
| `packages/bridge/src/config.ts`, `cli.ts` | Address, on and off |
| `packages/bridge/test/memory.test.ts` | New, with a fake Meko |
| `packages/bridge/README.md` | Setup steps |

The MCP SDK is already in the bridge's development packages. SPEC.md needs no new message type. If the owner wants the behavior written there, that goes first, in its own pull request.

## Privacy

- Off by default. With Meko on your own computer, notes are stored there. The agent that gets a note sends it to its AI company, like the rest of the message.
- With Meko Cloud, the notes, the saved turns and the text of every search go to Yugabyte. Every message is searched, so that is every message. The setup must say so before it turns on. Their [privacy policy](https://trust.yugabyte.com/legal/meko-connector-and-skills-privacy-policy/) says AI companies they work with process content too, and that it isn't used to train foundation models.
- The Meko key stays on the computer, in the OpenComs settings, and never in a log.
- Meko sends [anonymous usage stats](https://github.com/yugabyte/meko#usage-stats) unless you turn them off.

**Forgetting** has to remove more than the note:

- `memory_delete_by_id` works only for the agent that saved it, so the bridge sends that agent's id.
- The saved turns repeat the note. The bridge keeps a small list of which turns were given which note, and deletes those with `conversation_delete`.
- Meko Cloud also makes its own memories from saved turns. Those have to go too, with `memory_delete_all` for that one conversation. Never call it without the conversation: it would delete all of that agent's memories.
- It can't reach the agent's own session, the chat on the phone, or what an AI company keeps. The confirmation says so.

## Build order

| By | Done |
|---|---|
| Jan 6 | The organizer has said yes. If not, stop here. |
| Jan 7 | Trial with real Meko: save as one agent, find as another, delete, look at the trace |
| Jan 9 | Remember and use, with tests. `npx opencoms simulate` covers it without a watch. |
| Jan 11 | List below the reply, forget, traces |
| Jan 12 | Works on a real phone and watch with three agents. No new features after this. |
| Jan 13 | Someone else follows the setup steps |
| Jan 14 | Film |
| Jan 15 | The owner reads and submits, two days early |

Stop if the trial fails on January 7, or if remember and use don't work by January 10. Work on a separate branch: every push to the base branch goes out to people's phones.

## Not confirmed

- Whether existing software may enter, and whether Meko on your own computer counts.
- Free plan limits. The pricing page says 5 datapacks and 50 MB, the [home page](https://mekodata.ai/) says 10 and 100 MB.
- How long Meko Cloud keeps traces, and whether deleting a conversation deletes its trace. The docs don't say.
- How fast a search is on a normal computer, and how often it finds the right note.
- Who owns submitted work. The event pages don't say.
