# NOIR Lab website

**NOIR — Neuro-Oncology Imaging Research & AI**, Department of Radiology, Columbia University Irving Medical Center.

Live site: https://lordmoinak1.github.io/noir-lab/

## Updating content
All People, Publications, Activities and Funding entries live in **`data.js`** — edit it and push; GitHub Pages redeploys automatically.

- **People**: add `photo` (image URL or a file in this repo) and `links` (`email`, `scholar`, `github`, `linkedin`, `website`).
- **Publications**: compiled from Dr. Singh's indexed record (OpenAlex), imaging/AI work only. Add `{ year, title, authors, venue, type, cites, links: { paper } }`.
- **Funding**: empty list shows a "declassified soon" card; add `{ sponsor, title, id, role, period }`.

Home-page text is in `index.html`; styling in `styles.css`; interactions in `app.js`.
