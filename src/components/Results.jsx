import React, { useEffect, useState, useRef } from 'react'
import {
  Download,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Info,
  FolderPlus,
} from 'lucide-react'
import { formatSize } from '../registry.js'
import { getPreset } from '../presets.js'
export function useBlobUrl(blob) {
  const [entry, setEntry] = useState(null)
  useEffect(() => {
    if (!blob) {
      setEntry(null)
      return
    }
    const url = URL.createObjectURL(blob)
    setEntry({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return entry?.blob === blob ? entry?.url : null
}

function Report({ result }) {
  return (
    <div className="report">
      {result.note && <p className="field-help">{result.note}</p>}
      {result.checks.map(({ title, ok, value }) => (
        <div key={title} className="check-row">
          {ok === null ? (
            <Info aria-label="Manual review" size={17} />
          ) : ok ? (
            <CheckCircle2 aria-label="Passed" size={17} />
          ) : (
            <XCircle aria-label="Failed" size={17} />
          )}
          <div>
            <strong>{title}</strong>
            <p>{value}</p>
          </div>
        </div>
      ))}
      {result.details && (
        <>
          <h3>Embedded properties</h3>
          {!result.details.length && <p>No embedded properties found.</p>}
          <dl>
            {result.details.map(([k, v]) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </React.Fragment>
            ))}
          </dl>
        </>
      )}
      {[
        ['Matched terms', result.matched],
        ['Missing terms', result.missing],
      ].map(
        ([name, items]) =>
          items && (
            <div key={name}>
              <h3>{name}</h3>
              <p className="keywords">
                {items.length
                  ? items.map((w) => <span key={w}>{w}</span>)
                  : 'None'}
              </p>
            </div>
          ),
      )}
      {result.text !== undefined && (
        <details>
          <summary>Extracted text</summary>
          <pre>{result.text.trim() || 'No selectable text found.'}</pre>
        </details>
      )}
    </div>
  )
}
export default function Results({
  result,
  tool,
  files,
  s,
  total,
  onExport,
  handoff,
  collect,
  collection,
  openPreset,
}) {
  const url = useBlobUrl(result.blob)
  const ref = useRef()
  const file = result.file
  const preset = getPreset(s.preset)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [result])
  const label = {
    'image/jpeg': 'JPEG',
    'image/png': 'PNG',
    'application/pdf': 'PDF',
    'application/zip': 'ZIP',
  }[file?.type]
  return (
    <section
      ref={ref}
      className={
        'edit-panel output-panel ' +
        (result.checks?.some((c) => c.ok === false) ? 'needs-review' : '')
      }
      aria-live="polite"
    >
      <div className="panel-header">
        <h2>
          {file && <CheckCircle2 size={18} />}
          {result.title || 'Export ready'}
        </h2>
      </div>
      {tool.report ? (
        <>
          <Report result={result} />
          {tool.slug === 'validator' &&
            preset.tool !== 'validator' &&
            (files[0].type === 'application/pdf') ===
              (preset.format === 'PDF') && (
              <div className="report-next">
                <button
                  className="chip"
                  onClick={() => openPreset(preset, preset.tool, files)}
                >
                  Prepare with this preset <ArrowRight size={14} />
                </button>
              </div>
            )}
        </>
      ) : (
        <>
          {file.type.startsWith('image/') && url && (
            <div className="image-preview output-preview">
              <img src={url} alt="Processed result" />
            </div>
          )}
          <div className="output-info">
            <strong>{file.name}</strong>
            <p>
              {formatSize(total)} input <ArrowRight size={13} />
              <b>{formatSize(file.size)} output</b>
            </p>
            <small>
              {result.pages
                ? result.pages + ' page' + (result.pages === 1 ? '' : 's')
                : result.count
                  ? result.count + ' files'
                  : result.width
                    ? result.width +
                      ' × ' +
                      result.height +
                      ' px' +
                      (result.density ? ' · ' + result.density + ' DPI' : '')
                    : null}
            </small>
            {result.note && <p className="field-help">{result.note}</p>}
            <div className="export-actions">
              {url && (
                <a
                  className="button primary"
                  href={url}
                  download={file.name}
                  onClick={() =>
                    onExport({
                      slug: tool.slug,
                      name: file.name,
                      time: Date.now(),
                      size: file.size,
                    })
                  }
                >
                  <Download size={16} />
                  Download {label}
                </a>
              )}
              {preset && (
                <button
                  className="chip"
                  onClick={() => openPreset(preset, 'validator', [file])}
                >
                  Check this file
                </button>
              )}
              {label !== 'ZIP' && (
                <>
                  <button className="chip" onClick={() => handoff(file)}>
                    Use in another tool <ArrowRight size={14} />
                  </button>
                  <button
                    className="chip"
                    disabled={collection.includes(file)}
                    onClick={() => collect(file)}
                  >
                    <FolderPlus size={14} />
                    {collection.includes(file)
                      ? 'Added to pack'
                      : 'Add to pack'}
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
