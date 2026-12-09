# 0001. Build a static site with Astro

- Status: accepted
- Date: 2026-12-09
- RFC: none

## Context

A marketing site has to score Lighthouse 100 and stay under 16 kB per page before images. Its pages are content with almost no interaction, so a client-side framework would ship JavaScript no visitor needs.

## Decision

We will build the site as static pages with Astro, starting from the cteic/foundry `templates/marketing-site` template, and ship no client framework.

## Consequences

- Pages are HTML and inlined CSS, so the page weight budget is easy to hold.
- An interactive feature needs an Astro island or its own app.
- Moving to another framework means rewriting every page and layout.
