# Toolbox: toolbox.rzv1dk.com

Small browser-only tools. The first checks whether an email looks like phishing.

## Technical reference

| Item | Detail |
| --- | --- |
| Repo | `rzv1dk/toolbox.rzv1dk.com` (public) |
| Hosting | Cloudflare Pages, deploys on push or merge to `main` |
| Code | One HTML file per tool; `email-check/` at version 1.6.2; `functions/api/domain-check.js` |
| Data | None stored; email content stays in the browser |
| Sign-in | None, public |
| Online check | Optional and off by default; sends only the sender's registered domain (RDAP and Spamhaus) |
| Secret | `SPAMHAUS_DQS_KEY`, needed for the Spamhaus part |

## Requirements and decisions

- Paste or drop an email, including `.msg` and `.eml`, analysed on the page
- A likelihood percentage with plain reasons
- Experimental, provided as is
- Optional sender domain check that states exactly what is sent
- Open access; more tools to be added

## User guide

- **Check:** paste the full source or headers, or open a `.msg` or `.eml` file, then Analyse.
- **Online check:** tick it only if you want the sender's domain looked up.
- **Read the result:** a genuine sender is not the same as a safe request.

## Existing documentation

- `README.md` (privacy, limits and version history)
