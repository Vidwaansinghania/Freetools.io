# Freetools.io

![Freetools.io home page with its 12 categories and 451 tools, then the JSON formatter with input and formatted output](docs/demo.gif)

<sub>The [live site](https://vidwaansinghania.github.io/Freetools.io/): the home page, then the JSON formatter.</sub>

Free browser tools that run on your device. PDFs, images, code, data, text, design, security and files, with no sign-up and no uploads. Everything is processed in browser memory.

## Tools

451 tools in 12 categories. Images and PDFs are the largest groups; developer, utilities, data, text, design, security and social tools fill out the rest.

| Category | Tools |
|---|---|
| Images | Converter and compressor, resize, crop and batch tools, 25 filters and effects, text and watermark, mockups and frames, stitch and split, GIF maker and frame extractor, favicon and app icons, background removal, blur and redact, EXIF viewer and remover, palette and color extractor, generators, webcam photo, SVG to PNG, image to Base64, PDF to images, extract PDF images |
| PDF | Merge, split, organize and reorder pages; edit, annotate, sign and secure redaction; watermark, page numbers, header and footer, Bates numbering; crop, resize, margins, N-up and booklet; compress; protect, unlock and permissions; convert to and from images, text, Markdown, HTML and Word; viewer, compare and inspectors |
| Developer | JSON, JWT, regex, Base64/URL/HTML, cron and timestamps; hex, binary, Base32, Morse and Unicode encoders; SQL, XML, HTML, CSS and YAML formatters; curl, fetch, axios and HTTPie code; git, semver and .gitignore helpers; IP, CIDR, subnet and IPv6 calculators; chmod; CSS clamp and unit calculators; JWT signing, TOTP, RSA, SSH and key-pair generators; HTTP, MIME, header and regex references; hex viewer, CSS playground, code to image |
| Data | CSV preview, cleaner, validator, formatter, sorter, splitter and merger; JSON studio, viewer, diff, schema, JSONPath and TypeScript types; flatten and unflatten; CSV and JSON to SQL INSERT; CSV charts; statistics, standard deviation and percentiles; mock data; plus CSV to JSON, YAML to JSON, number bases and text diff |
| Text | Extractors for URLs, emails, hashtags, numbers and phones; find and replace; line numbers; Markdown TOC, links, formatter and diff; HTML to Markdown; duplicate-word and phrase finders; readability; Unicode fancy text styles; redactor; plus word counter, case converter, line cleaner and Markdown preview |
| Design | Palette, type scale, spacing scale and responsive font calculators; CSS generators for glass, neumorphism, neo-brutalism, buttons, blobs, noise, radius and text shadow; SVG viewer, optimizer and inspector; DPI and print size; plus color converter with WCAG contrast, gradients and shadows |
| Security | Password and passphrase generators, PIN, random hex and Base64 keys, token inspector, MD5/SHA hashes for text and files, UUID/ULID/NanoID, AES-256-GCM encrypt and decrypt |
| Files | ZIP creator and viewer, file info and magic-bytes hex header, file size analyzer, duplicate finder, file compare, folder overview, batch rename to ZIP, password file encryption (AES-256-GCM) |
| Utilities | Loan, EMI, mortgage (Canadian and US compounding), compound interest, CAGR, SIP, ROI and tax calculators; percentage, fraction, statistics and scientific calculators; dates, working days, time zones and age; stopwatch, timers, world clock; tone, noise and metronome; random pickers; barcodes and QR (generator, vCard, scanner); unit converters |
| Social | Post graphics at every platform size, profile picture maker, social image resizer, hashtag and caption tools, thread splitter, share links, character counter |
| Business | Invoice, quote, receipt, bill, proforma, credit note, purchase order, packing slip, expense report and timesheet-to-invoice documents (print or save as PDF); discount, margin, markup, break-even, commission, revenue, profit margin and ad metrics (ROAS, CTR, CPM, CPC, conversion rate) |
| Career | One-page résumé layouts and cover letter layout with page-fit checks, job keyword matcher |

## Run it

```powershell
npm install
npm run dev       # local dev server
npm run test      # unit tests (Vitest)
npm run build     # typecheck and production build into dist/
npm run preview   # serve the production build
```

## Publishing

Pushing to `main` runs `.github/workflows/deploy.yml`, which tests and builds the site and publishes the result to the `gh-pages` branch. GitHub Pages serves that branch (Settings, Pages, Deploy from a branch, `gh-pages`, root).

## Add a tool

1. Create a component in `src/tools/<category>/` that default-exports a React component.
2. Add its title, summary and description to the `tools` block in `src/i18n/locales/en.ts`.
3. Register it in the `TOOLS` array in `src/tools/registry.ts` with an id, category, icon, keywords and a lazy import.

## Design

The theme takes its colours, type and shape from a Cornell-inspired design system: black, white and a sparing Tuscan red, near-square corners and hairline borders, with Space Grotesk for text, Instrument Serif italic in the home headline and Space Mono for labels. Dark is the default, there is a light theme, and a higher-contrast palette applies when your system asks for it. The tokens are in `src/styles/theme.css`. Freetools.io is not connected to Cornell University and uses none of its logos.

## Credits and license

Freetools.io is inspired by [Jellykit.org](https://jellykit.org/), the browser-only toolkit whose idea and layout this project follows.

MIT. The code started from [jellykit-i18n](https://github.com/paipiange/jellykit-i18n) by paipiange, also MIT, and the original copyright notice is kept in `LICENSE`. The English-only rewrite, rebrand and theme are separate changes on top of it.

## Privacy

Nothing leaves your browser. The page sets a Content Security Policy with `connect-src 'none'`, so the browser itself blocks any network request the code might try to make. This also covers the PDF engine (pdf.js), whose background worker is built into the page so that it follows the same rule. The only things stored are your theme, favorites and recent tools, in your own browser's local storage.
