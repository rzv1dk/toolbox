# Toolbox

Small, self-contained browser tools. Each tool is a single HTML file with no build step, no external dependencies and no server.

## Tools

| Tool | Path | What it does |
|---|---|---|
| Email check | [`email-check/`](email-check/) | Checks whether an email is genuine or likely phishing. Paste the full source or internet headers, or open an Outlook `.msg` or `.eml` file. Reports SPF, DKIM, DMARC and alignment, lookalike domains, display name tricks, Reply-To redirection, risky links and attachments, Microsoft 365 spam verdicts and the delivery route, with a likelihood percentage and plain-language reasons. |

## Privacy

Tools run entirely in the browser. The email check page sets a Content Security Policy (`connect-src 'none'`, `form-action 'none'`) so it cannot send pasted content anywhere, and it never renders the email's own HTML. Nothing pasted is stored.

## Using

Open the tool's `index.html` directly in a browser, or serve the repository with GitHub Pages or Cloudflare Pages.

## Limits of the email check

- It relies on the authentication results stamped by the receiving mail server. Only trust the topmost `Authentication-Results` header from your own server.
- It does not re-verify DKIM signatures or confirm a mailbox exists, as both would need network lookups.
- The likelihood percentage is a transparent heuristic, not a trained model.
- A genuine sender is not the same as a safe request: a compromised real mailbox passes every authentication check.
