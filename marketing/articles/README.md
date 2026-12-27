# Articles

Four drafts for a blog, DEV or Medium. **Nothing here is published, and nothing goes out without Tyler's yes.**

| Article | For | Before it goes out |
|---|---|---|
| [Your AI agents belong on your wrist](agents-on-your-wrist.md) | Anyone who uses AI agents | Tyler fills in or deletes the marked opening. Try Allow and Deny once each on a real wrist. |
| [One app, many AI agents](many-agents-one-app.md) | Developers | Nothing |
| [How a relay can deliver your agent's messages without reading them](encrypted-relay.md) | Developers, security readers | Tyler is fine with naming the limits. People had time to update to `opencoms` 0.1.18 and the phone app released with it, because the article describes a gap that older versions still have. |
| [Put Claude, ChatGPT or Grok on your Wear OS watch](getting-started.md) | People who want to try it | Follow it once from start to finish on a clean phone and computer |

## Where each one may go

Rules read on December 26, 2026. Read them again before posting.

- **Your own blog:** all four, as they are.
- **Medium:** all four. AI help must be named [within the first two paragraphs](https://help.medium.com/hc/en-us/articles/22576852947223-Artificial-Intelligence-AI-content-policy), which the Medium version does. No paywall.
- **DEV:** AI help must be named, which the last line does. DEV [doesn't want articles that promote a business](https://dev.to/devteam/guidelines-for-ai-assisted-articles-on-dev-17n6), so the relay and "One app, many AI agents" articles fit best.
- **Hacker News:** the [guidelines](https://news.ycombinator.com/newsguidelines.html) say "Please don't put generated text in HN posts." Tyler has to write the post and every comment by hand, and ask nobody for votes. Linking an AI-drafted article is a risk too: link the repository instead.

## How to post

- `node make-posts.mjs <article.md> <commit> <folder>` makes a version to paste for Medium (`.medium.html`) and one for DEV (`.dev.md`), with full addresses for pictures and links. The commit is one that is on GitHub and has the pictures.
- **Medium:** open the `.medium.html` in a browser, select all, copy, and paste into a new story. If a picture doesn't come along, upload it from `images/`.
- **DEV:** paste the whole `.dev.md` into the editor. `published: false` keeps it a draft. If Medium has it first, add `canonical_url: <the Medium address>` at the top.
- The links go to this repository's current address. Change them if it moves.
- The status, version and limits are from December 27, 2026 ("on your wrist": December 26). Check them on the day.

The pictures show the app's screens with made-up messages. `make-pictures.mjs` draws them. No company's logo is in them, because most owners have to agree before one goes public. `--logos all` draws the same with logos.
