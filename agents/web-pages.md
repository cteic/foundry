# Public web pages for agents

A public page has three readers: a person on a phone, a search engine and an AI assistant. The assistant fetches the page to answer a question. The last two do not run JavaScript and do not see layout. A page that looks right in one desktop browser can still be invisible to them, and broken at 390 px.

These rules come from an audit of six cteic sites in December 2026. Each rule names the defect that audit found.

**Build** means the `@cteic/site-check` CLI fails when run on the built site. The build command alone does not run it, so add it as its own step. **Browser** means a Playwright test at 1280 by 800 and 390 by 844. **Review** means check it yourself before opening the PR.

## Head tags

Every page that a search engine may index has all of these. Put them in one layout so a new page cannot miss them.

| Rule                                                                                                                                              | The defect it stops                                                        | Checked by         |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------ |
| A `<title>` and a meta description that no other page shares                                                                                      | Two pages compete for one search result                                    | Build              |
| The description says what the page holds now, in under 160 characters                                                                             | A page with nine demos still said "four short recordings"                  | Review             |
| The description ends in one full stop, and structured data states the same role, name and offers as the visible page                              | A description ended in ".." and JSON-LD named a job title the page did not | Review             |
| `<link rel="canonical">` with an absolute URL                                                                                                     | A second page of a site shipped with no `<link>` tags at all               | Build              |
| `og:title`, `og:description`, `og:type`, `og:url`, and an absolute `og:image`                                                                     | A shared link showed no preview image                                      | Build              |
| `og:url` equals the canonical. In Next.js a page-level `openGraph` replaces the parent's whole block, image included, so build it from one helper | A Lahinch page shared under the home page's title and URL                  | Build              |
| The `og:image` is 1200 by 630 px, and `twitter:card` is `summary_large_image`                                                                     | A small or relative image is dropped by the preview                        | Build, then review |
| `<link rel="icon">` on every page, not only the home page                                                                                         | A sub-page showed the browser's blank tab icon                             | Build              |
| `/favicon.ico` answers as well as the SVG icon                                                                                                    | Crawlers and older browsers ask for it and got 404                         | Review             |
| JSON-LD that names the organisation or person, the site, and the page's subject                                                                   | An assistant could not tell who makes the product                          | Build, then review |
| `<html lang>` set, with the right language on text in another one                                                                                 | A screen reader read Irish place names with English rules                  | Build              |

Use the schema.org type that fits: `Organization` and `WebSite` on every page, `SoftwareApplication` for a product, `Person` for an author, `Article` or `BlogPosting` for a post, `BreadcrumbList` below the home page. State only facts that the page also shows.

## Found by search engines and AI assistants

| Rule                                                                                       | The defect it stops                                                              | Checked by         |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | ------------------ |
| `robots.txt` exists, names the sitemap, and does not shut out the crawlers listed below    | A site with no rule for AI crawlers leaves the answer to the host                | Build              |
| A sitemap lists every indexable page and nothing else                                      | A private route in the sitemap, or a public page missing from it                 | Build, then review |
| The sitemap and `llms.txt` list only URLs that answer 200. A flagged-off route leaves both | Two routes in the sitemap redirected to the home page                            | Review             |
| Every indexable page has an HTML link from another page                                    | Feature pages were reachable only through the sitemap                            | Review             |
| A feed or a link is advertised only when it has content                                    | An RSS link pointed at an empty feed                                             | Review             |
| `/llms.txt` opens with `# Name`, then a one-line summary, then links to the key pages      | An assistant had to guess what the product is from the home page                 | Build, then review |
| The words that explain the product are in the HTML the server sends                        | An app shell with an empty `<div id="root">` reads as a blank page               | Review             |
| Every parent of a real path answers. `/work/krang/` means `/work/` is a page or a redirect | `/work/` returned 404 while the case studies linked back to "All work"           | Build              |
| The live site answers 200 to `curl -A GPTBot` and `curl -A ClaudeBot`                      | A CDN setting blocked AI crawlers on a site whose `robots.txt` let them in       | Review             |
| The live `robots.txt` is the same as the file in the repo                                  | A CDN prepended its own block that disallowed GPTBot and ClaudeBot on four sites | Review             |
| Private, app and API routes stay disallowed, and carry `noindex`                           | A logged-in route in a search result                                             | Review             |

The crawlers: Googlebot, Bingbot, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot and Google-Extended. Name them in `robots.txt` even when `*` already allows them. A named group is a decision a reader can see.

"Build, then review" marks a rule the CLI checks only in part. It proves that JSON-LD parses, that a sitemap file exists, that `llms.txt` opens with a heading, and that alt text is not a file name. A reviewer checks what each one says.

To test what a crawler reads, fetch the page with `curl` and search the output for the page's main heading and first paragraph.

## Structure

| Rule                                                                           | The defect it stops                                                    | Checked by         |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ------------------ |
| One `<header>`, one `<nav>`, one `<main>` and one `<footer>`, and one `h1`     | A home page built from `<div>` alone, beside a sub-page with landmarks | Build, browser     |
| Every link has an `href` and a name. A skip link is finished or absent         | An empty `<a href="">` sat first in the page                           | Build              |
| Alt text describes the picture. Never build it from a file name                | `alt` read "after-dashboard-light" after a theme toggle                | Build, then review |
| A decorative SVG has `aria-hidden="true"`                                      | A screen reader announced an unnamed graphic                           | Review             |
| Every page of one site shares its header, logo, footer and main call to action | A product tour had a different logo and no way back to the waitlist    | Review             |
| The logo links to the home page                                                | A logo that was not a link                                             | Review             |
| A link either always opens a new tab or never does, for one destination        | The same site opened in a new tab from a button and not from the text  | Review             |

## Layout at 390 px and 1280 px

Check every page at both sizes. A static check cannot see any of these.

| Rule                                                                                               | The defect it stops                                                   | Checked by |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------- |
| No link disappears on a phone. Hidden links move into a menu                                       | Two of four header links vanished at 390 px with no menu              | Browser    |
| An open menu has a solid background                                                                | The hero heading showed through a translucent menu                    | Browser    |
| A code block sets its own text colour, and scrolls or wraps inside its box                         | Unhighlighted lines took the body's dark colour on a dark block       | Browser    |
| A scrolling box styles its scrollbar from theme tokens                                             | A bright white system scrollbar across a dark card                    | Review     |
| Code comments meet 4.5:1 too                                                                       | Dim grey comments on a dark background                                | Browser    |
| Space an icon from its label with `gap`. A flex container drops the space character                | "Read the case study→" and "←All work"                                | Review     |
| Inline links inside a sentence stay inline. Give the 44 px target to padding, not `display: block` | Footer links broke onto their own lines and left a full stop stranded | Browser    |
| A grid has no orphan. Pick a column count that divides the items, or let the last one span         | One card alone on a row beside two empty columns                      | Review     |
| The page never scrolls sideways                                                                    | A wide table or a long URL pushed the page past the screen            | Browser    |
| An icon means what its label says                                                                  | A house icon on a card titled "Development"                           | Review     |

## Without JavaScript

| Rule                                                                                     | The defect it stops                                         | Checked by |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------- |
| A form has `action` and `method`, and the server handles the post                        | A waitlist form reloaded the page with the email in the URL | Browser    |
| A contact address can be read and copied. An obfuscated one has a `<noscript>` fallback  | A contact link that did nothing until a script ran          | Browser    |
| A demo is a `<video controls muted playsinline preload="none">` with a poster, not a GIF | A 786 kB GIF with no pause control                          | Review     |
| Nothing plays by itself for a reader who asks for less motion                            | A looping demo ignored `prefers-reduced-motion`             | Browser    |

## Copy

| Rule                                                                        | The defect it stops                                                  | Checked by |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------- |
| One voice per page: "we" or "I", not both                                   | A company home page with one card in the first person                | Review     |
| One form for a repeated label                                               | "2025 - Present" beside "2026 - present"                             | Review     |
| Irish words keep their fadas                                                | "Teicneolaiochta" for "Teicneolaíochta"                              | Review     |
| Text from an API is not repeated by the template around it                  | "Status Yellow Status Yellow" where a badge and a title both said it | Browser    |
| A count in copy or a description matches the page                           | "four recordings" above nine                                         | Review     |
| A legal or non-affiliation line appears once per page, in its exact wording | The same disclaimer rendered twice on six pages                      | Browser    |

## Run the checks

```sh
pnpm add -D @cteic/site-check
pnpm build
pnpm exec site-check
```

Then run the repo's Playwright suite at both sizes, and fetch the deployed preview as a crawler:

```sh
curl -s -o /dev/null -w '%{http_code}\n' -A 'GPTBot' https://example.com/
curl -s -A 'GPTBot' https://example.com/ | grep -c '<h1'
curl -s -A 'ClaudeBot' https://example.com/ | grep -c '<h1'
```

A 403 on the first command is a host setting. A count of 0 on the other two is the same setting. A challenge page can answer 200 and hold no heading. The repo cannot fix it. Say so in the PR's Pending section. On Cloudflare the settings are "Block AI bots" and "Managed robots.txt".

## Before and after the work

- Confirm that the domain is ours before auditing it. A product's name with another ending can belong to someone else.
- A local browser test starts its own server on its own port. A test that reuses whatever holds the port can pass against another build.
- The live site is deployed only from a pushed, merged branch. A deploy from a laptop leaves the repo behind the site, and the next deploy removes the page.
