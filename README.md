# FormKit Studio

A local-first workbench for application photos, signatures, and PDFs. Astro generates static pages and React handles file intake, editing, and downloads in the browser.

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

The static site is generated in `dist/`. The production service worker caches the studio for offline use after the first visit. Localhost and HTTPS support service workers. A static host can serve this directory at the origin root. The included `_headers` file is compatible with Cloudflare Pages.

## Tests

Run the unit tests with `npm test`. Install Chromium once with `npx playwright install chromium` and run `npm run check` for unit tests, the production build, and browser tests. The browser suite starts a temporary preview on port 4378. Set `FORMKIT_BROWSER` to use an existing Chromium executable.

## Tools

| Tool | Output |
| --- | --- |
| Photo resizer | JPEG with specified dimensions, DPI, and minimum and maximum KB. Choose a centered crop or white margins. |
| Signature cleaner | Auto-cropped PNG with black ink on a white or transparent background. |
| Merge & split PDFs | Drag, move, delete, and rotate page thumbnails. Save one PDF or a ZIP of individual pages. |
| JPEG converter | A JPEG rendered from a HEIC, JPG, PNG, or WebP image. Camera and GPS metadata are discarded. |
| Name & date stamp | JPEG with the candidate’s name and date on an appended white strip. |
| Images to PDF | One PDF page per image, sized to A4 or the image. |
| Compress PDF | A PDF under a chosen limit. The compressor tries to preserve text before optionally flattening pages into images. |
| Passport & visa photo | A repositionable crop with eye and head guides. Only the photograph is exported. |
| Signature stacker | A JPEG with three signatures arranged vertically. |
| PDF password | Password-protected PDF with AES-256, or an unlocked copy using the current password. |
| Handwritten declaration | A straightened and cropped JPEG with the requested pixel and file sizes. |
| Redact personal details | A flattened PDF or PNG with the marked areas replaced by black pixels. |
| ATS keyword checker | Matched and missing job terms, section checks, and the PDF’s reading order. |
| Resume metadata | Embedded PDF properties, extracted text, and signs of character encoding problems. |
| Portal readiness | A checklist of the file properties covered by the selected notice. |
| Application ZIP | A single archive with editable names, file size suffixes, and unique entries. |

## Using the studio

Drop, paste, or choose files from the workspace. Use Ctrl+K or ⌘K to find a tool. Each tool has a local sample. Use **Check this file** after applying a preset, or **Use in another tool** to keep working on an export. **Add to pack** collects results for the ZIP tool. The selection and pack live in tab memory and are cleared on reload or close. Favorites and up to 20 export records are stored in localStorage. Recent exports can be cleared in the studio.

## Implementation notes

The resizer reports an error if the requested pixel dimensions cannot fit the maximum size. It measures the encoded file, uses 1,024 bytes per KB, and inserts JPEG comment segments if the file falls below the minimum. The JFIF header stores the horizontal and vertical density. [JFIF specification](https://www.w3.org/Graphics/JPEG/jfif.pdf)

The 48 source-linked entries in `src/presets.js` generate individual routes under `/presets/`. File checks use the specified format and byte range and distinguish preferred, minimum, and exact dimensions. Some notices specify only a size range, so editable export dimensions are starting values. Face coverage, content, current exam rules, and visual quality need manual review.

The dated IBPS CSA XV photograph preset uses the preferred 200 × 230 pixel dimensions and 20–50 KB file range in the 2025 notice. Applicants should select the specifications from their own notice. [IBPS guidelines, Annexure IV](https://www.ibps.in/wp-content/uploads/DetailedNotification_CRP_CSA_XV_Final_for_Website_12.9.2025.pdf#page=55)

Tool definitions live in `src/registry.js`. Image functions and the worker are in `src/engine/`. PDF, HEIC, and password processing modules load on demand. The production service worker caches them for offline use. The service worker only caches the build’s static asset list. The production page policy blocks fetch and XMLHttpRequest. Dedicated workers load locally hosted PDF and WebAssembly resources. The privacy walkthrough is at `/privacy/`.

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
