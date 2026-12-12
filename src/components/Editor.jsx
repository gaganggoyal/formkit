import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Plus,
  X,
  Upload,
  FileText,
  SlidersHorizontal,
  Image as ImageIcon,
  LoaderCircle,
  Star,
} from 'lucide-react'
import { categories, formatSize } from '../registry.js'
import { getPreset, presetSettings } from '../presets.js'
import { packNames } from '../engine/archive.js'
import { extensionMatches } from '../engine/files.js'
import { runTool, resultName } from '../engine/export.js'
import { decodeHeic } from '../engine/process.js'
import { Framing, MaskEditor, PageManager } from './CanvasTools.jsx'
import Settings, { initialSettings } from './Settings.jsx'
import Results, { useBlobUrl } from './Results.jsx'
import { demoFiles, sampleJob } from './Samples.js'

function FileRow({ file, i, tool, move, remove, files, s, update, packName }) {
  const isPdf = file.type === 'application/pdf'
  const url = useBlobUrl(
    !isPdf && tool.multiple && file.type !== 'image/heic' ? file : null,
  )
  return (
    <div className="file-row">
      <span className="file-icon">
        {url ? (
          <img src={url} alt="" />
        ) : isPdf ? (
          <FileText size={18} />
        ) : (
          <ImageIcon size={18} />
        )}
      </span>
      <div className="file-info">
        <strong>{file.name}</strong>
        <small>
          {formatSize(file.size)} · {file.type.split('/')[1].toUpperCase()}
        </small>
        {!extensionMatches(file) && (
          <small className="format-note">
            Extension mismatch · using detected format
          </small>
        )}
        {packName && (
          <>
            <input
              aria-label={'Name for ' + file.name}
              placeholder={file.name.replace(/\.[^.]+$/, '')}
              maxLength={90}
              value={s.labels[i] || ''}
              onChange={(e) => {
                const labels = [...s.labels]
                labels[i] = e.target.value
                update({ labels })
              }}
            />
            <small>{packName}</small>
          </>
        )}
      </div>
      {tool.multiple && (
        <>
          <button
            className="icon-button"
            aria-label={'Move ' + file.name + ' up'}
            disabled={!i}
            onClick={() => move(i, i - 1)}
          >
            <ArrowUp size={15} />
          </button>
          <button
            className="icon-button"
            aria-label={'Move ' + file.name + ' down'}
            disabled={i === files.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDown size={15} />
          </button>
        </>
      )}
      <button
        className="icon-button"
        aria-label={'Remove ' + file.name}
        onClick={() => remove(i)}
      >
        <X size={15} />
      </button>
    </div>
  )
}

export default function Editor({
  tool,
  files,
  setFiles,
  choose,
  back,
  preset,
  replacePreset,
  rememberForm,
  star,
  saved,
  heading,
  backLabel = 'Tool library',
  defaults,
  ...actions
}) {
  const slug = tool.slug
  const [s, setSettings] = useState(() =>
    initialSettings(slug, preset, defaults),
  )
  const [result, setResult] = useState(null),
    [error, setError] = useState('')
  const [message, setMessage] = useState(''),
    [reading, setReading] = useState(false)
  const [decoded, setDecoded] = useState(null),
    [decodeError, setDecodeError] = useState('')
  const [sampleBusy, setSampleBusy] = useState(false)
  const sampleFile = useRef(null)
  const operation = useRef(null),
    sampleId = useRef(0)
  const pack = slug === 'packager',
    pages = slug === 'merge-pdf',
    crop = ['passport-photo', 'declaration'].includes(slug)
  const needsDecode =
    !pack && slug !== 'validator' && files.some((f) => f.type === 'image/heic')
  const prepared = needsDecode
    ? decoded?.original === files
      ? decoded.ready
      : []
    : files
  const first = prepared[0]
  const inputUrl = useBlobUrl(
    !tool.multiple &&
      first?.type.startsWith('image/') &&
      first.type !== 'image/heic'
      ? first
      : null,
  )
  const names = pack ? packNames(files, s.labels) : []
  const busy = !!message
  function cancel() {
    operation.current?.abort()
    setMessage('')
  }
  function update(patch) {
    cancel()
    setResult(null)
    setError('')
    setSettings((prev) => ({ ...prev, ...patch }))
    if (patch.preset === '' && preset) replacePreset('')
  }
  // Frames the sample portrait for square and portrait photo presets.
  function sampleFrame(id) {
    const p = getPreset(id)
    return p && p.width === p.height
      ? { zoom: 110, panX: 0, panY: -3, angle: 0 }
      : { zoom: 163, panX: 0, panY: -3, angle: 0 }
  }
  function choosePreset(id) {
    const p = getPreset(id)
    const next = p ? presetSettings(p) : initialSettings(slug, null, defaults)
    // A form's pixel size replaces a KB page's shape-keeping fit.
    if (p && s.fit === 'inside') next.fit = 'contain'
    if (slug === 'passport-photo' && first && sampleFile.current === first)
      Object.assign(next, sampleFrame(id))
    update(
      p
        ? next
        : {
            preset: '',
            minKB: next.minKB,
            maxKB: next.maxKB,
            width: next.width,
            height: next.height,
            dpi: next.dpi,
            fit: next.fit,
          },
    )
    replacePreset(id)
    rememberForm(p ? p.form : '')
  }
  useEffect(() => {
    const controller = new AbortController()
    setDecodeError('')
    setDecoded(null)
    if (needsDecode) {
      const prepare = async () => {
        const ready = []
        for (const file of files)
          ready.push(await decodeHeic(file, controller.signal))
        if (!controller.signal.aborted) setDecoded({ original: files, ready })
      }
      prepare().catch((e) => {
        if (!controller.signal.aborted) setDecodeError(e.message)
      })
    }
    setResult(null)
    setError('')
    setMessage('')
    setSampleBusy(false)
    setSettings((prev) => ({
      ...prev,
      ...(crop && files[0] !== sampleFile.current
        ? { zoom: 100, panX: 0, panY: 0, angle: 0 }
        : {}),
      masks: [],
      order: [],
      password: '',
      confirm: '',
      ...(files.length ? {} : { labels: [] }),
    }))
    return () => {
      sampleId.current++
      controller.abort()
      operation.current?.abort()
    }
  }, [files])
  async function sample() {
    const id = ++sampleId.current
    setSampleBusy(true)
    setError('')
    try {
      const demo = await demoFiles(tool, getPreset(s.preset))
      if (id !== sampleId.current) return
      sampleFile.current = demo[0]
      if (slug === 'passport-photo') update(sampleFrame(s.preset))
      if (slug === 'ats-checker' && !s.job) update({ job: sampleJob })
      if (slug === 'name-date-photo-maker' && !s.name)
        update({ name: 'Avery Shah', date: '2026-01-15' })
      setFiles(demo)
    } catch {
      if (id === sampleId.current)
        setError('Could not open the sample. Choose a local file.')
    } finally {
      if (id === sampleId.current) setSampleBusy(false)
    }
  }
  function reorder(from, to) {
    const next = [...files],
      labels = files.map((_, i) => s.labels[i])
    const [removed] = next.splice(from, 1),
      [label] = labels.splice(from, 1)
    if (to !== undefined) {
      next.splice(to, 0, removed)
      labels.splice(to, 0, label)
    }
    update({ labels })
    setFiles(next)
  }
  useEffect(() => {
    if (slug === 'validator' && first && !busy) {
      const timer = setTimeout(() => submit(), 80)
      return () => clearTimeout(timer)
    }
  }, [first, s.preset])
  const disabled =
    !first ||
    busy ||
    reading ||
    (pages && !s.order.length) ||
    (tool.limit && files.length !== tool.limit)
  async function submit(e) {
    e?.preventDefault()
    if (disabled) return
    const ctrl = new AbortController()
    operation.current = ctrl
    const progress = (text) => {
      if (!ctrl.signal.aborted) setMessage(text)
    }
    setError('')
    setResult(null)
    progress('Processing…')
    try {
      const output = await runTool(tool, prepared, s, ctrl.signal, progress)
      if (ctrl.signal.aborted) return
      if (output.blob) {
        output.file = new File(
          [output.blob],
          resultName(tool, files[0], output, s),
          { type: output.blob.type },
        )
        if (crop || slug === 'photo-resizer' || slug === 'triple-signature-maker')
          output.density = s.dpi
      }
      setResult(output)
      if (slug === 'pdf-password')
        setSettings((prev) => ({ ...prev, password: '', confirm: '' }))
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e.message)
    } finally {
      if (!ctrl.signal.aborted) setMessage('')
    }
  }
  const total = files.reduce((sum, f) => sum + f.size, 0)
  const action = pages
    ? s.separate
      ? 'Split pages'
      : files.length > 1
        ? 'Merge PDFs'
        : 'Save PDF'
    : slug === 'pdf-password' && s.mode === 'unlock'
      ? 'Unlock PDF'
      : tool.action
  return (
    <>
      <div className="editor-nav">
        <button className="back-link" onClick={back}>
          <ArrowLeft size={15} />
          {backLabel}
        </button>
        <button
          className={'chip ' + (saved ? 'saved' : '')}
          aria-pressed={saved}
          onClick={star}
        >
          <Star size={15} />
          {saved ? 'Saved' : 'Save tool'}
        </button>
      </div>
      {heading || (
        <div className="page-heading editor-heading">
          <div
            className={
              'category-label cat-' + categories.indexOf(tool.category)
            }
          >
            <i />
            {tool.category}
          </div>
          <h1>{tool.name}</h1>
          <p>{tool.description}</p>
        </div>
      )}
      <div className="editor-layout">
        <div className="editor-work">
          <section className="edit-panel">
            <div className="panel-header">
              <h2>
                {tool.multiple
                  ? 'Source files'
                  : tool.pdf
                    ? 'Source PDF'
                    : tool.mixed
                      ? 'Source file'
                      : 'Source image'}
              </h2>
              {files.length > 0 && (
                <button
                  className="text-button"
                  onClick={choose}
                  disabled={files.length === tool.limit}
                >
                  {tool.multiple ? <Plus size={15} /> : <Upload size={15} />}{' '}
                  {tool.multiple ? 'Add files' : 'Replace'}
                </button>
              )}
            </div>
            {!files.length ? (
              <div className="editor-drop">
                <div className="hero-icon">
                  <Upload size={22} />
                </div>
                <h3>
                  Drop{' '}
                  {tool.pdf
                    ? 'PDF' + (tool.multiple ? 's' : '')
                    : tool.mixed
                      ? 'your files'
                      : tool.multiple
                        ? 'images'
                        : 'an image'}{' '}
                  here
                </h3>
                <p>
                  {tool.pdf
                    ? 'PDF'
                    : tool.mixed
                      ? 'JPG, PNG, WebP, HEIC, PDF'
                      : 'JPG, PNG, WebP, HEIC'}{' '}
                  · up to 50 MB each
                </p>
                <button className="button primary" onClick={choose}>
                  <Upload size={15} />
                  Choose {tool.multiple ? 'files' : 'file'}
                </button>
                <button
                  className="text-button"
                  disabled={sampleBusy}
                  onClick={sample}
                >
                  {sampleBusy ? 'Opening sample…' : 'Try a sample'}
                </button>
              </div>
            ) : (
              <>
                {decodeError && (
                  <p className="alert" role="alert">
                    {decodeError}
                  </p>
                )}
                {needsDecode && !first && !decodeError && (
                  <p className="progress-line">Decoding HEIC…</p>
                )}
                {first && crop && (
                  <Framing
                    file={first}
                    settings={s}
                    update={update}
                    passport={slug === 'passport-photo'}
                  />
                )}
                {first && slug === 'redactor' && (
                  <MaskEditor
                    key={inputUrl || first.name + first.size}
                    file={first}
                    inputUrl={inputUrl}
                    masks={s.masks}
                    update={update}
                  />
                )}
                {inputUrl && !crop && slug !== 'redactor' && (
                  <div className="image-preview">
                    <img src={inputUrl} alt="Original image" />
                  </div>
                )}
                <div className="file-list">
                  {files.map((file, i) => (
                    <FileRow
                      key={i}
                      file={file}
                      i={i}
                      tool={tool}
                      files={files}
                      s={s}
                      update={update}
                      move={reorder}
                      remove={(i) => reorder(i)}
                      packName={names[i]}
                    />
                  ))}
                </div>
                {pages && (
                  <PageManager
                    files={files}
                    order={s.order}
                    update={update}
                    onLoading={setReading}
                  />
                )}
              </>
            )}
          </section>
          {result && (
            <Results
              result={result}
              tool={tool}
              files={files}
              s={s}
              total={total}
              {...actions}
            />
          )}
        </div>
        <form className="edit-panel settings" onSubmit={submit}>
          <div className="panel-header">
            <h2>
              <SlidersHorizontal size={17} />
              {tool.report ? 'Check settings' : 'Output settings'}
            </h2>
          </div>
          <div className="settings-body">
            <Settings
              tool={tool}
              s={s}
              update={update}
              choosePreset={choosePreset}
              files={files}
            />
            {error && (
              <div role="alert" className="alert">
                {error}
              </div>
            )}
            <button
              className="button primary process-button"
              disabled={!!disabled}
              type="submit"
            >
              {busy && <LoaderCircle size={16} className="spin" />}
              {message || action}
              {!busy && <ArrowRight size={15} />}
            </button>
            {busy && (
              <button type="button" className="text-button" onClick={cancel}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  )
}
