# Toolbox

Small, self-contained browser tools. Each tool is a single HTML file with no build step, no external dependencies and no server.

## Tools

| Tool | Path | What it does |
|---|---|---|
| Email check | [`email-check/`](email-check/) | Checks whether an email is genuine or likely phishing. Paste the full source or internet headers, or open an Outlook `.msg` or `.eml` file. Reports SPF, DKIM, DMARC and alignment, lookalike domains, display name tricks, Reply-To redirection, risky and misrepresented links, hidden text, text coloured to match the background, hidden instructions aimed at AI assistants, invisible characters, risky attachments, Microsoft 365 spam verdicts and the delivery route, with a likelihood percentage and plain-language reasons. |

## Disclaimer

These are personal, experimental tools, provided free, "as is", for information and experimental use only. They are not an organisational or production service. They come with no warranty and, to the maximum extent permitted by law, no liability for any loss arising from their use. Results are heuristic estimates, not security or professional advice. See the disclaimer on each tool's page.

## Privacy

Tools run entirely in the browser. The email check page sets a Content Security Policy (`connect-src 'self'`, `form-action 'none'`) so it can only ever talk to its own site, never renders the email's own HTML, and stores nothing pasted.

### Optional sender domain check (off by default)

When the user ticks "Also check the sender's domain online", the page sends **one value only**: the registered domain name of the From address (for example `example.com`) to `/api/domain-check` on the same site. The email, headers, body, addresses, Reply-To, links and attachments are never sent. Free webmail domains and domains on the user's trusted list are never sent.

`functions/api/domain-check.js` (a Cloudflare Pages Function) then:

- asks the domain's registry for its registration date over RDAP (registry found from the IANA bootstrap file). `.au` domains are never sent to the registry, because auDA does not publish creation dates;
- asks Spamhaus, through Cloudflare's DNS-over-HTTPS resolver, whether the domain is on the Domain Blocklist (DBL) or Zero Reputation Domains list (ZRD). This needs a free Spamhaus Data Query Service key stored as the encrypted Pages secret `SPAMHAUS_DQS_KEY`. Without it, this part is skipped.

Registries and Spamhaus see Cloudflare's server, not the user. Public answers are cached for up to an hour. The function keeps no record of lookups.

## Using

Open the tool's `index.html` directly in a browser, or serve the repository with Cloudflare Pages. This repository deploys automatically to Cloudflare Pages on every push or merge to `main`.

## Limits of the email check

- It relies on the authentication results stamped by the receiving mail server. Only trust the topmost `Authentication-Results` header from your own server.
- It does not re-verify DKIM signatures or confirm a mailbox exists.
- Domain age is only available where the registry publishes it through RDAP. Spamhaus results need the `SPAMHAUS_DQS_KEY` secret and are for low-volume, non-commercial use under Spamhaus's terms.
- The likelihood percentage is a transparent heuristic, not a trained model.
- A genuine sender is not the same as a safe request: a compromised real mailbox passes every authentication check.

## Email check versions

The version is shown under the page heading and in `<meta name="version">`. Bump both, and add a line here, with each change.

- **1.6.2** (22 Dec 2026): Tidier buttons: Analyse, Open and Clear in one even row with matching styles and hover states; samples as smaller pill buttons.
- **1.6.1** (22 Dec 2026): Domains on the trusted list count as trusted when authentication confirms them (lowers the score); a trusted domain that fails authentication is flagged as spoofing. Trusted domains are never sent to the online check.
- **1.6.0** (22 Dec 2026): Optional, off-by-default online check of the sender's domain only: registration age (RDAP) and Spamhaus DBL/ZRD reputation, through the site's own `/api/domain-check`. Content Security Policy now allows same-site requests only (`connect-src 'self'`). Disclaimer and page text state exactly what is sent.
- **1.5.0** (21 Dec 2026): Marks links that go to the sender's own domain (or its subdomains) and summarises whether all, some or none of the links stay on that domain, listing the other domains.
- **1.4.1** (21 Dec 2026): Disclaimer states this is a personal, experimental tool for information and experimental use only.
- **1.4.0** (21 Dec 2026): Wider harmful file type checks for attachments and links: programs, scripts, shortcuts, disk images, web pages, OneNote and help files (high); archives, macro-enabled Office and RTF files (medium). Detects double extensions, padded names, text direction tricks, files whose content does not match their name (programs, shortcuts, disk images, web pages, zips), dangerous files inside zip archives, password-protected archives (and the password sent in the same email), macros hidden in .docx/.xlsx/.pptx, and links that download harmful file types. Adds an expandable disclaimer at the top of the page.
- **1.3.0** (21 Dec 2026): Finds hidden text (display none, zero size, tiny font, off-screen, transparent), text coloured to match its background, instructions aimed at AI assistants (in hidden text, HTML comments and attributes, or visible text), zero-width characters inside words and text direction overrides. Adds a Hidden content table. Short hidden inbox preview lines are noted but not penalised.
- **1.2.0** (21 Dec 2026): Trusts Microsoft 365 internal mail (`AuthAs: Internal`), so expected "none" SPF, DKIM and DMARC results are not penalised. Treats a sender on the recipient's own domain, or on `sa.gov.au`, as internal. Stops flagging file names in link text as addresses. Detects trusted names placed in front of another domain, brand names in link text, https text on http links, and redirect links, checking their final destination.
- **1.1.0** (20 Dec 2026): Full-width layout, DKIM domain from `header.i`, split iCloud authentication results, Apple Mail drag guidance.
- **1.0.0** (20 Dec 2026): First release.
