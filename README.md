# Freetools.io

![Freetools.io home page with 167 tools, then the JSON formatter with input and formatted output](docs/demo.gif)

<sub>The [live site](https://vidwaansinghania.github.io/Freetools.io/): the tool list, then the JSON formatter.</sub>

Free browser tools that run on your device. PDFs, images, code, data, text, design, security and files, with no sign-up and no uploads. Everything is processed in browser memory.

## Tools

167 tools in 9 categories, most of them for images and PDFs.

| Category | Tools |
|---|---|
| Images | Converter and compressor, resize, crop and batch tools, 25 filters and effects, text and watermark, mockups and frames, stitch and split, GIF maker and frame extractor, favicon and app icons, background removal, blur and redact, EXIF viewer and remover, palette and color extractor, generators, webcam photo, SVG to PNG, image to Base64, PDF to images, extract PDF images |
| PDF | Merge, split, organize and reorder pages; edit, annotate, sign and secure redaction; watermark, page numbers, header and footer, Bates numbering; crop, resize, margins, N-up and booklet; compress; protect, unlock and permissions; convert to and from images, text, Markdown, HTML and Word; viewer, compare and inspectors |
| Developer | JSON formatter and validator, JWT decoder, regex tester, Base64/URL/HTML codec, cron parser, Unix timestamp converter |
| Data | CSV to JSON, YAML to JSON, number base converter, text diff |
| Text | Word and frequency counter, case converter, line cleaner, Markdown preview |
| Design | Color converter with WCAG contrast, CSS gradient generator, CSS shadow builder |
| Security | Password generator, MD5/SHA hashes for text and files, UUID/ULID/NanoID, AES-256-GCM encrypt and decrypt |
| Files | ZIP creator and viewer, file info and magic-bytes hex header |
| Utilities | QR code generator (PNG and SVG), unit converter |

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

The theme follows the McLaren design system: papaya `#ff8000` with black, white and greys, square corners with a 45° cut on the top-right, flat surfaces with one shadow under the header, Archivo for headlines and Noto Sans for body text. The tokens are in `src/styles/theme.css`. There is no McLaren logo or proprietary typeface in this repo.

## Credits and license

Freetools.io is inspired by [Jellykit.org](https://jellykit.org/), the browser-only toolkit whose idea and layout this project follows.

MIT. The code started from [jellykit-i18n](https://github.com/paipiange/jellykit-i18n) by paipiange, also MIT, and the original copyright notice is kept in `LICENSE`. The English-only rewrite, rebrand and McLaren theme are separate changes on top of it.

## Privacy

Nothing leaves your browser. The page sets a Content Security Policy with `connect-src 'none'`, so the browser itself blocks any network request the code might try to make. This also covers the PDF engine (pdf.js), whose background worker is built into the page so that it follows the same rule. The only things stored are your theme, favorites and recent tools, in your own browser's local storage.
