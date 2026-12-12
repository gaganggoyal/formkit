# PhotoSizeKB

[photosizekb.com](https://photosizekb.com) resizes photos, signatures, and PDFs to the exact KB and pixel size that exam, job, and visa forms ask for. Astro generates static pages and React handles file intake, editing, and downloads in the browser, so files stay on the device.

## Run locally

Use Node.js 22.19 or later and npm. The repository pins the Node 22 release line for CI.

```sh
npm ci
npm run dev
```

Open the address printed by Astro. To verify and serve the production build, run the following commands.

```sh
npm test
npm run build
npm run preview
```

The static site is generated in `dist/`. On the first visit, the production service worker caches the core files, about 5.5 MB. The HEIC decoder, pdf.js character maps and image decoders, and the form, KB size, and redirect pages are cached when they first load, and a page that was never opened renders offline from the cached app shell. With Data Saver on, the service worker is not registered. Localhost and HTTPS support service workers. Serve this directory at the origin root. The build also writes the sitemaps, `robots.txt`, and `404.html`, and each page has a canonical link and a link preview image for the address in `src/brand.js`.

## Tests

Run the unit tests with `npm test`. Install Chromium once with `npx playwright install chromium` and run `npm run check` for unit tests, the production build, and browser tests. The browser suite starts a temporary preview on port 4378. `npm run test:live` runs it against the live site instead. Set `CHROMIUM_PATH` to use an existing Chromium executable.

## Deploy

photosizekb.com and www.photosizekb.com point to a VPS where an edge Caddy handles HTTPS for every site on the server. PhotoSizeKB runs behind it in its own small Caddy container, `photosizekb-web`, which serves the files in `/var/www/photosizekb.com`. A release only replaces those files, so it never restarts the edge or the container.

- `deploy/Caddyfile` configures the site's web server: security and cache headers, file types, and the 404 page.
- `deploy/docker-compose.yml` runs `photosizekb-web`. It publishes no ports and joins the edge's Docker network, which `EDGE_NETWORK` in a `.env` file next to it names.
- `deploy/edge.caddy` has the blocks for the edge's Caddyfile: the redirect from www, compression, and the proxy to `photosizekb-web`.

One-time setup on the server, after copying `deploy/Caddyfile` and `deploy/docker-compose.yml` to `/root/photosizekb`:

```sh
mkdir -p /var/www/photosizekb.com
cd /root/photosizekb
echo 'EDGE_NETWORK=<edge network>' > .env
docker compose up -d
```

Then add the blocks in `deploy/edge.caddy` to the edge's Caddyfile, and validate and reload the edge, which obtains the certificates:

```sh
docker exec <edge container> caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker exec <edge container> caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

After changing `deploy/Caddyfile`, copy it to `/root/photosizekb` and run `docker restart photosizekb-web`.

To release, run this from the repository, then check the live site:

```sh
DEPLOY_HOST=user@photosizekb.com npm run deploy
npm run test:live
```

`npm run deploy` runs `npm run check`, then `scripts/deploy.sh` copies `dist/` to `/var/www/photosizekb.com` with rsync over SSH. Set `DEPLOY_PATH` for another directory. Hashed files in `/_astro/` from earlier releases stay on the server, so pages that are already open keep working. Every other file is replaced at the end of the transfer. To remove hashed files from releases more than 30 days old, run `find /var/www/photosizekb.com/_astro -type f -mtime +30 -delete` on the server right after a deploy.

`npm run test:live` runs the browser tests against https://photosizekb.com instead of a local preview. To test another address, set `BASE_URL`, as in `BASE_URL=https://example.com npm run test:browser`.

The pages' Content-Security-Policy blocks third-party scripts and network requests, so analytics or ad code will not run unless the policy in `src/components/Page.astro` and `deploy/Caddyfile` changes.

The name, address, support link, and default title and description are in `src/brand.js`. After changing `public/icon.svg`, run `node scripts/brand-assets.mjs` to render the PNG icons and the link preview image `public/og-image.png`.

## Tools

| Tool | Output |
| --- | --- |
| Photo resizer | JPEG with specified dimensions, DPI, and minimum and maximum KB. Choose a centered crop, white margins, or the original shape scaled down to fit within the dimensions. |
| Signature cleaner | Auto-cropped PNG with black ink on a white or transparent background. Ruled lines, printed boxes, and paper or table edges stay out of the crop, and small specks away from the strokes are removed. |
| Merge & split PDFs | Drag, move, delete, and rotate page thumbnails. Save one PDF or a ZIP of individual pages. |
| JPEG converter | A JPEG rendered from a HEIC, JPG, PNG, or WebP image. Camera and GPS metadata are discarded. |
| Name & date photo maker | JPEG with the candidate’s name and date on a white strip below the photo or over its bottom edge. Dates print as DD-MM-YYYY or another chosen format. |
| Images to PDF | One PDF page per image, sized to the image or to A4 in the image’s orientation. |
| Compress PDF | A PDF within a chosen KB range. A file that already fits is kept unchanged, and one below the minimum is padded without changing its pages. Otherwise the compressor tries to preserve text before optionally flattening pages into images. |
| Passport & visa photo | A repositionable crop with eye and head guides. Only the photograph is exported. |
| Triple signature maker | A JPEG with three signatures arranged vertically. |
| PDF password | Password-protected PDF with AES-256, or an unlocked copy using the current password. An empty password removes editing restrictions from a PDF that opens without one. |
| Handwritten declaration | A straightened and cropped JPEG with the requested pixel and file sizes. |
| Redact personal details | A flattened PDF or PNG with the marked areas replaced by black pixels. |
| ATS keyword checker | Matched and missing job terms, section checks, and the PDF’s reading order. |
| Resume metadata | Embedded PDF properties, extracted text, and signs of character encoding problems. |
| Portal readiness | A checklist of the file properties covered by the selected notice. JPEGs turned by an EXIF tag are flagged for review. |
| Application ZIP | A single archive with editable names, file size suffixes, and unique entries. |

## Using PhotoSizeKB

Choose a form under **Applying for** on the workspace to see each upload it asks for, with its size and a **Prepare** button. **Prepare** opens the form’s page, such as `/exams/ibps-po/`, which has a tab for each upload above the tool, then the official sizes, notes from the notice, and common reasons for rejection. Every tool then opens with that form’s matching document until you choose another form or **Custom settings**. Tool settings also have **Form** and **Document** lists.

**KB sizes** lists pages for common targets, such as `/resize-photo-to-20kb/`, `/resize-signature-10kb-to-20kb/`, and `/compress-pdf-to-200kb/`. Each opens the tool set to that size and links to the forms that ask for it.

Drop, paste, or choose files from the workspace. Use Ctrl+K or ⌘K to find a tool. Each tool has a local sample. Use **Check this file** after applying a preset, or **Use in another tool** to keep working on an export. **Add to pack** collects results for the ZIP tool. The selection and pack live in tab memory and are cleared on reload or close. Favorites, the chosen form, and up to 20 export records are stored in localStorage. The **Buy me a coffee** button in the header is a plain link to buymeacoffee.com/photosizekb, so pages load nothing from that site. Records can be cleared on the Recent exports page.

## Implementation notes

The resizer reports an error if the requested pixel dimensions cannot fit the maximum size. It measures the encoded file and aims for a size that passes whether a portal counts 1,000 or 1,024 bytes per KB: at least the minimum at 1,024 bytes, at most the maximum at 1,000 bytes, and a margin of up to 1% of the maximum on both sides. A range too narrow for both readings, or equal limits, uses 1,024 bytes per KB. JPEG comment segments fill any shortfall below the minimum. Portal readiness flags a file that passes only at 1,024 bytes per KB. The JFIF header stores the horizontal and vertical density. [JFIF specification](https://www.w3.org/Graphics/JPEG/jfif.pdf)

`src/presets.js` lists 18 forms in four groups (exams, government jobs, bank jobs, and ID and travel) with 55 source-linked uploads. Each form has one page at `/exams/<slug>/`, and each upload is a tab at `/exams/<slug>/#<document>`. Addresses from before these pages, `/presets/<upload>/` and those of the previous IBPS notices, redirect to the matching tab. File checks use the specified format and byte range and distinguish preferred, minimum, and exact dimensions. Some notices specify only a size range, so editable export dimensions are starting values. Face coverage, content, current exam rules, and visual quality need manual review.

The IBPS Clerk (CSA XVI) photograph preset uses the preferred 200 × 230 pixel dimensions and 20–50 KB file range in the 2026 notice, unchanged from 2025. Applicants should select the specifications from their own notice. [IBPS guidelines, Annexure IV](https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=55)

Compress PDF pads a file below the minimum with an incremental update after the original bytes: an unreferenced stream of spaces, then a cross-reference section whose trailer points to the original document catalog. The pages and the bytes covered by an earlier digital signature stay as they were. Rewriting or flattening a PDF removes digital signatures. Compress PDF, Merge & split PDFs, and PDF password say so when the input is signed.

The signature cleaner compares each pixel with its neighborhood. Faint pixels count as ink only near strong strokes, so paper texture, shadows, and light ruled lines drop out. The crop starts from curved strokes. Long straight marks, such as paper or table edges, join only when they lie close to the strokes, like an underline, and a large frame around the signature is ignored.

`src/seo.js` builds the search pages from the form data: titles of up to 60 characters, descriptions of up to 155, headings, the spec table, questions, structured data (`WebApplication`, `BreadcrumbList`, and `FAQPage`, without ratings), the links between forms and KB sizes, and the sitemaps. Submit `https://photosizekb.com/sitemap-index.xml` in Google Search Console. It lists `sitemap-core.xml` (home, hubs, tools, and privacy), `sitemap-kb.xml`, and `sitemap-exams.xml`, each with a `lastmod` date and no priority or change frequency. `robots.txt` names the index and blocks nothing, since search engines need `/_astro/` to render pages.

- **Add a form:** add it to `src/presets.js` with a `slug` without a year, a `short` name for titles, and the notice's `year`. The page, sitemap entry, and links to and from KB sizes follow.
- **Update a notice:** change its sizes and `year`, and set `updated: 'YYYY-MM-DD'` on the form, the UTC date of the release, so its sitemap date changes. The address stays the same.
- **Release a site-wide change,** such as new pages or wording: set `released` in `src/seo.js` to the UTC date of the release. Titles show a notice's year only from that year on.
- **Add a KB size:** add it to `exactKB`, `rangeKB`, or `pdfKB` in `src/seo.js`.

Tool definitions live in `src/registry.js`. `/tools/signature-stacker/` and `/tools/name-date-stamp/` redirect to the renamed Triple signature maker and Name & date photo maker. Image functions and the worker are in `src/engine/`. PDF, HEIC, and password processing modules load on demand. The service worker only caches files from the build’s static asset list, and `scripts/offline.mjs` decides which of them are cached on install. The production page policy blocks fetch and XMLHttpRequest. Dedicated workers load locally hosted PDF and WebAssembly resources. The privacy walkthrough is at `/privacy/`.

<details>
<summary>Sample artwork and generation prompts</summary>

The built-in ImageGen tool generated the [folder illustration](public/art/folder.webp) and [alpine sample](public/art/alpine-sample.jpg). The same tool generated the fictional [portrait](public/art/portrait.jpg). Cards use [alpine](public/art/alpine-thumb.webp) and [portrait](public/art/portrait-thumb.webp) thumbnails.

**Folder prompt**

A single stylized editorial risograph illustration of an open manila yellow office file folder holding a cream document with gray horizontal lines and a folded corner, and a small white bordered photographic print of angular alpine mountains with sage green foothills, ochre sun and dusty lilac sky, tipped forward in front of the papers. Three-quarter slightly overhead angle. Folder body golden butter yellow and warm ochre, strong fine dark ink outlines, screenprinted halftone grain and restrained offset print texture, very crisp silhouette, modest dark hatching. Art-directed vintage office stationery, modern playful utility software illustration. A small detached four-point dark sparkle and black hand drawn motion lines near the top. Central compact landscape composition, entirely visible, absolutely no text, letters, faces or watermark, isolated on transparent background, no backdrop or floor.

**Alpine sample prompt**

A small vintage illustrated alpine landscape postcard printed in offset lithography. A warm butter-yellow sun in a dusty pale blush sky, striking layered slate blue mountains with ivory snow, rolling middle-distance sage green ridges and pine trees in dark forest teal in the near foreground. Rocky mountain peak is in the right half, left half rolling hills. Soft risograph grain across the image and softly worn ink. Art is flat, detailed and charming, graphic 1950s national parks mid-century travel illustration. Horizontal 3:2 image, edge-to-edge artwork with straight rectangular edges, no frame, no border, no print mockup, no typography or logos.

**Portrait prompt**

A studio photograph of a fictional adult South Asian woman, age 27, facing straight into camera with neutral pleasant closed-mouth expression, in a neat muted teal collared shirt. Symmetrical straight-ahead ID photo pose, dark hair neatly tied back, both ears visible, no glasses. Plain white background, full front diffuse lighting, natural skin texture, crisp realistic photography. Vertical 4:5 composition. Include shoulders and upper chest and generous empty space above head, centered face, from crown of head to chin about 52 percent of picture height. No writing, frames, logos, jewelry or other objects.

</details>
