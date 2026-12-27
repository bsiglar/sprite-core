# Which idea to enter

[Entry](entry.md) · [Build plan](plan.md) · read on December 27, 2026

**Recommended: Second look.** An agent asks for your OK on your watch. Three open models from different makers read the exact request and compare it with what you asked for. You see what they flag and where they disagree. You still decide.

## Scores

1 to 5, our own judgment. The first four are the contest's criteria, a quarter each.

| Idea | Build | Presentation | Impact | Idea | Total of 20 | Work | Everyday use |
|---|---|---|---|---|---|---|---|
| **Second look** | 5 | 5 | 4 | 4 | **18** | Medium | High |
| **Ask several.** One question, one answer that says where the models disagree | 3 | 4 | 2 | 2 | 11 | Small | Low |
| **Show it.** Send a photo; Nemotron reads it and hands your agent a task | 3 | 5 | 3 | 3 | 14 | Small | Medium |
| **Worth a buzz?** An open model decides which agent messages reach your wrist | 3 | 2 | 3 | 3 | 11 | Medium | Medium |
| **Talk to tasks.** A recording becomes jobs for your agents | 3 | 4 | 3 | 2 | 12 | Medium | Medium |

## Why

- **Second look** builds on what OpenComs already has: requests from several agents on one watch. It needs what Token Factory has: several makers' models behind one key. The disagreement of the first idea becomes useful, because a decision is waiting.
- **Ask several** is well known since [llm-council](https://github.com/karpathy/llm-council), and few people need three opinions on a watch question.
- **Show it** makes the best use of Nemotron's vision, but the agents people already have read photos too. Second look borrows it: if you sent a photo with your message, Nemotron reads that as well.
- **Worth a buzz?** is hard to show in three minutes.
- **Talk to tasks** doesn't need Nebius, and the recorder is experimental.

## The problem is real

- Anthropic says people accept [93% of permission prompts](https://www.anthropic.com/engineering/claude-code-auto-mode) and stop reading closely.
- A [study of real Claude Code sessions](https://alphaxiv.org/abs/2612.36092) read what people typed when they said no. 64% of it changed the direction of the work and 5% mentioned danger. So the check must ask "is this what you wanted?", not only "is this dangerous?".

## What a strict judge will say

- **"This exists."** Partly. [ccgate](https://dev.to/tak848/ccgate-delegate-claude-code-codex-cli-permission-prompts-to-an-llm-274c) and [vibecop](https://github.com/bnaylor/vibecopd) let one model answer the prompts, and several apps show prompts on a phone. Ours never answers for you, uses several makers, and shows the disagreement. Don't claim to be first.
- **"Does it help?"** Only a test can say. The plan starts with one and publishes the result, good or bad.
- **"People will trust the check blindly."** It never says "safe", and the full request stays above the buttons.

## What won elsewhere

- Nebius' [last challenge](https://nebius.com/blog/posts/serverless-ai-builders-challenge-winners): plain-language hospital summaries, a dashboard that compares models, and a test rig that breaks groups of agents. All three measured something.
- OpenAI's [Build Week](https://developers.openai.com/blog/build-week-winners): several winners suggest, and a person decides.
- GitLab's [hackathon](https://about.gitlab.com/blog/gitlab-ai-hackathon-2026-meet-the-winners/): one judge said the winner "feels like a product, not a hackathon project".

Our reading: one clear user, one problem, a measured result.

## Bonus prize

A project wins at most one.

| Award | Needs | Fit |
|---|---|---|
| **NVIDIA**, $5,000 cash | Meaningful use of Nemotron 3.5 Super VL | **Aim for this.** Token Factory [has it](https://nebius.com/models/nvidia/Nemotron-3.5-Super-VL), with picture input. It is one of the three readers and reads your photo |
| Tavily, $5,000 in credits | A working call to Tavily | Possible: look up a package before it's installed. Extra work, and credits instead of cash |
| Composio, a year of Pro and $4,000 in credits | A working call to Composio | None |
