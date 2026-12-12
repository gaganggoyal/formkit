import React from 'react'
import { getPreset, presetSettings, presets } from '../presets.js'
import { Source, FormSelect } from './Presets.jsx'
import { sampleJob } from './Samples.js'
import { dateFormats, formatDate } from '../engine/stamp.js'

// `defaults` are a page's own settings, such as a KB page's target.
export function initialSettings(slug, preset, defaults) {
  const base = {
    width: 200,
    height: 230,
    minKB: 20,
    maxKB: 50,
    dpi: 200,
    fit: 'contain',
    preset: '',
    background: 'white',
    sensitivity: 55,
    quality: 90,
    name: '',
    date: '',
    dateFormat: dateFormats[0],
    strip: 'below',
    paper: 'A4',
    zoom: 100,
    panX: 0,
    panY: 0,
    angle: 0,
    coverage: 75,
    clean: true,
    order: [],
    masks: [],
    labels: [],
    separate: false,
    mode: 'protect',
    password: '',
    confirm: '',
    job: '',
    flatten: true,
  }
  const custom = {
    'compress-pdf': { maxKB: 300, minKB: 0 },
    'triple-signature-maker': { width: 400, height: 400, maxKB: 100 },
    declaration: { width: 800, height: 400, minKB: 50, maxKB: 100 },
    'passport-photo': {
      width: 420,
      height: 540,
      dpi: 305,
      minKB: 0,
      maxKB: 240,
      zoom: 100,
    },
    validator: { preset: presets[0].id },
  }
  return {
    ...base,
    ...custom[slug],
    ...defaults,
    ...(preset ? presetSettings(preset) : {}),
  }
}
export default function Settings({ tool, s, update, choosePreset, files }) {
  const slug = tool.slug,
    preset = getPreset(s.preset)
  const crop = slug === 'passport-photo' || slug === 'declaration'
  const dimensions =
    crop || slug === 'photo-resizer' || slug === 'triple-signature-maker'
  const presetTool =
    (dimensions && slug !== 'triple-signature-maker') ||
    slug === 'compress-pdf' ||
    slug === 'validator'
  function bind(key, custom = false) {
    return {
      value: s[key],
      onChange: (e) =>
        update({ [key]: e.target.value, ...(custom ? { preset: '' } : {}) }),
    }
  }
  function num(key, title, max = 4000, min = 1) {
    return (
      <label>
        {title}
        <input
          type="number"
          required
          step={1}
          min={min}
          max={max}
          {...bind(key, true)}
        />
      </label>
    )
  }
  function slider(key, title, min, max, unit = '%', step = 1) {
    return (
      <label>
        {title}{' '}
        <b>
          {s[key]}
          {unit}
        </b>
        <input type="range" step={step} min={min} max={max} {...bind(key)} />
      </label>
    )
  }
  function toggle(key, text) {
    return (
      <label className="check-field">
        <input
          type="checkbox"
          checked={s[key]}
          onChange={(e) => update({ [key]: e.target.checked })}
        />
        {text}
      </label>
    )
  }
  return (
    <>
      {presetTool && (
        <>
          <FormSelect value={s.preset} tool={slug} onPick={choosePreset} />
          {preset && <Source preset={preset} />}
        </>
      )}
      {crop && (
        <>
          {slider('zoom', 'Zoom', 25, 400)}
          {slider('angle', 'Straighten', -45, 45, '°', 0.25)}
          {slug === 'passport-photo' &&
            slider('coverage', 'Head guide', 50, 90)}
          <details>
            <summary>Fine positioning</summary>
            {slider('panX', 'Horizontal', -100, 100)}
            {slider('panY', 'Vertical', -100, 100)}
          </details>
          <button
            type="button"
            className="text-button"
            onClick={() => update({ angle: 0, panX: 0, panY: 0, zoom: 100 })}
          >
            Reset framing
          </button>
        </>
      )}
      {dimensions && (
        <>
          <div className="field-pair">
            {num('width', 'Width (px)')}
            {num(
              'height',
              'Height (px)',
              4000,
              slug === 'triple-signature-maker' ? 3 : 1,
            )}
          </div>
          {num('dpi', 'Resolution (DPI)', 2400)}
        </>
      )}
      {(dimensions || slug === 'compress-pdf') && (
        <>
          {slug === 'photo-resizer' && (
            <div className="quick-targets" aria-label="Quick maximum size">
              {[20, 50, 100, 200].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={'chip ' + (+s.maxKB === n ? 'active' : '')}
                  onClick={() => update({ maxKB: n, minKB: 0, preset: '' })}
                >
                  {n} KB
                </button>
              ))}
            </div>
          )}
          {slug === 'compress-pdf' && (
            <div className="quick-targets">
              {[200, 300, 500, 1024].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={'chip ' + (+s.maxKB === n ? 'active' : '')}
                  onClick={() => update({ maxKB: n, minKB: 0, preset: '' })}
                >
                  {n === 1024 ? '1 MB' : n + ' KB'}
                </button>
              ))}
            </div>
          )}
          <div className="field-pair">
            {num(
              'minKB',
              'Minimum (KB)',
              slug === 'compress-pdf' ? 51200 : 10000,
              0,
            )}
            {num(
              'maxKB',
              'Maximum (KB)',
              slug === 'compress-pdf' ? 51200 : 10000,
            )}
          </div>
          {slug === 'photo-resizer' && (
            <label>
              Image fit
              <select {...bind('fit')}>
                <option value="contain">Fit with white margins</option>
                <option value="cover">Fill and crop from center</option>
                <option value="inside">Keep shape, fit inside</option>
              </select>
            </label>
          )}
          {slug === 'photo-resizer' && s.fit === 'inside' && (
            <p className="field-help">
              The image keeps its shape and shrinks to fit within the width and
              height. A smaller image keeps its size.
            </p>
          )}
          {dimensions && (
            <p className="field-help">
              The JPEG is sized to pass whether a portal counts 1 KB as 1,000
              or 1,024 bytes. Enter the same minimum and maximum for an exact
              size of 1,024 bytes per KB. A JPEG comment fills any shortfall.
            </p>
          )}
        </>
      )}
      {slug === 'triple-signature-maker' && (
        <>
          {toggle('clean', 'Clean and crop each signature')}
          <p className="field-help">
            {files.length} of 3 selected. The first image appears at the top.
          </p>
        </>
      )}
      {(slug === 'signature-cleaner' ||
        (slug === 'triple-signature-maker' && s.clean)) &&
        slider('sensitivity', 'Ink sensitivity', 1, 100)}
      {slug === 'signature-cleaner' && (
        <>
          <label>
            Background
            <select {...bind('background')}>
              <option value="white">White paper</option>
              <option value="transparent">Transparent</option>
            </select>
          </label>
          <p className="field-help">
            The PNG is cropped around the detected ink. Small specks away from
            the strokes are removed. Increase sensitivity for lighter strokes.
          </p>
        </>
      )}
      {slug === 'jpeg-converter' && (
        <>
          {slider('quality', 'JPEG quality', 10, 100)}
          <p className="field-help">
            Keeps the original dimensions and fills transparent areas with
            white. HEIC uses the primary still image.
          </p>
        </>
      )}
      {slug === 'name-date-photo-maker' && (
        <>
          <label>
            Candidate name
            <input
              required
              maxLength={80}
              placeholder="Full name"
              {...bind('name')}
            />
          </label>
          <label>
            Photo date
            <input required type="date" {...bind('date')} />
          </label>
          <label>
            Date format
            <select {...bind('dateFormat')}>
              {dateFormats.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          <label>
            Strip position
            <select {...bind('strip')}>
              <option value="below">Below the photo (adds height)</option>
              <option value="over">Over the bottom of the photo</option>
            </select>
          </label>
          <p className="field-help">
            {s.date && 'Prints ' + formatDate(s.date, s.dateFormat) + '. '}
            {s.strip === 'over'
              ? 'The strip covers the bottom of the photo and keeps its size.'
              : 'The white strip increases the image height. Use Photo resizer afterwards to set a final size.'}
          </p>
        </>
      )}
      {slug === 'images-to-pdf' && (
        <>
          <label>
            Page size
            <select {...bind('paper')}>
              <option value="A4">A4 with margins</option>
              <option value="image">Fit each image</option>
            </select>
          </label>
          <p className="field-help">
            Each image becomes one page, turned to match a landscape image. Use
            the arrows to change their order.
          </p>
        </>
      )}
      {slug === 'compress-pdf' && (
        <>
          {toggle('flatten', 'Allow image-only pages if needed')}
          <p className="field-help">
            The compressor tries to keep text first. Image-only pages flatten
            forms and lose selectable text. A PDF below the minimum gets
            invisible padding after its original bytes. Any saved copy loses a
            digital signature, so upload the original if a portal verifies
            it.
          </p>
        </>
      )}
      {slug === 'merge-pdf' && (
        <>
          <label>
            Export as
            <select
              value={s.separate ? 'zip' : 'pdf'}
              onChange={(e) => update({ separate: e.target.value === 'zip' })}
            >
              <option value="pdf">One combined PDF</option>
              <option value="zip">Separate PDFs in a ZIP</option>
            </select>
          </label>
          <p className="field-help">
            Arrange individual pages, rotate scans, or remove pages before
            saving. Adding or moving a source file restores all its pages.
          </p>
        </>
      )}
      {slug === 'pdf-password' && (
        <>
          <label>
            Operation
            <select
              value={s.mode}
              onChange={(e) =>
                update({ mode: e.target.value, password: '', confirm: '' })
              }
            >
              <option value="protect">Protect with AES-256</option>
              <option value="unlock">Unlock with current password</option>
            </select>
          </label>
          <label>
            {s.mode === 'protect' ? 'New password' : 'Current password'}
            <input
              required={s.mode === 'protect'}
              type="password"
              autoComplete="off"
              {...bind('password')}
            />
          </label>
          {s.mode === 'protect' && (
            <label>
              Confirm password
              <input
                type="password"
                required
                autoComplete="new-password"
                {...bind('confirm')}
              />
            </label>
          )}
          <p className="field-help">
            {s.mode === 'unlock' &&
              'Leave the password empty if the PDF opens without one but blocks editing or printing. '}
            The password is used locally and stays out of your export history.
          </p>
        </>
      )}
      {slug === 'ats-checker' && (
        <>
          <label>
            Job description
            <textarea
              required
              placeholder="Paste the responsibilities and skills from the listing…"
              rows={8}
              {...bind('job')}
            />
          </label>
          <button
            type="button"
            className="text-button"
            onClick={() => update({ job: sampleJob })}
          >
            Use sample job description
          </button>
        </>
      )}
      {slug === 'metadata' && (
        <p className="field-help">
          Inspect document properties, embedded tags and the text a reader can
          extract from each page.
        </p>
      )}
      {slug === 'packager' && (
        <p className="field-help">
          Edit each name beside its file. The ZIP contains the original bytes
          with a size suffix. Repeated names get a unique number.
        </p>
      )}
      {slug === 'redactor' && (
        <p className="field-help">
          {s.masks.length} marked areas. The exported{' '}
          {files[0]?.type === 'application/pdf'
            ? 'PDF uses flattened pages'
            : 'PNG uses new pixels'}
          . Review the coverage before downloading. Text, layers and original
          metadata are discarded.
        </p>
      )}
    </>
  )
}
