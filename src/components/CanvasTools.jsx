import React, { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Undo2,
  RotateCw,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { decodeImage } from '../engine/files.js'
import { framedImage } from '../engine/geometry.js'

export function Framing({ file, settings, update, passport }) {
  const [image, setImage] = useState()
  const [error, setError] = useState('')
  const target = useRef(null),
    start = useRef()
  useEffect(() => {
    let active = true
    decodeImage(file)
      .then((img) => {
        if (active) setImage(img)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [file])
  useEffect(() => {
    if (!image) return
    const c = target.current
    const ratio = Math.min(
      1,
      1100 / Math.max(+settings.width, +settings.height),
    )
    if (!(ratio > 0) || settings.width < 1 || settings.height < 1) return
    const surface = framedImage(image, {
      ...settings,
      width: Math.max(1, Math.round(settings.width * ratio)),
      height: Math.max(1, Math.round(settings.height * ratio)),
    })
    c.width = surface.width
    c.height = surface.height
    const ctx = c.getContext('2d')
    ctx.drawImage(surface, 0, 0)
    ctx.strokeStyle = '#543091'
    ctx.lineWidth = Math.max(1, c.width / 275)
    ctx.setLineDash([c.width / 55, c.width / 70])
    if (passport) {
      const radius = (c.height * settings.coverage) / 200
      ctx.beginPath()
      ctx.ellipse(
        c.width / 2,
        c.height * 0.475,
        radius * 0.74,
        radius,
        0,
        0,
        Math.PI * 2,
      )
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, c.height * 0.425)
      ctx.lineTo(c.width, c.height * 0.425)
      ctx.stroke()
    } else {
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath()
        ctx.moveTo(0, (c.height * i) / 4)
        ctx.lineTo(c.width, (c.height * i) / 4)
        ctx.stroke()
      }
    }
  }, [image, settings, passport])
  const clamp = (n) => Math.min(100, Math.max(-100, Math.round(n)))
  return error ? (
    <p className="alert">{error}</p>
  ) : (
    <div className="crop-stage">
      <canvas
        aria-label="Crop preview. Drag to reposition."
        ref={target}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = {
            x: e.clientX,
            y: e.clientY,
            panX: settings.panX,
            panY: settings.panY,
          }
        }}
        onPointerMove={(e) => {
          if (!start.current || !e.currentTarget.hasPointerCapture(e.pointerId))
            return
          const r = e.currentTarget.getBoundingClientRect(),
            p = start.current
          update({
            panX: clamp(p.panX + (100 * (e.clientX - p.x)) / r.width),
            panY: clamp(p.panY + (100 * (e.clientY - p.y)) / r.height),
          })
        }}
        onLostPointerCapture={() => (start.current = null)}
      />
      <p>
        Drag to position.{' '}
        {passport
          ? 'Align the head and eyes with the guides.'
          : 'Use the lines to level the writing.'}{' '}
        Guides stay out of the export.
      </p>
    </div>
  )
}
function bound(n) {
  return Math.min(1, Math.max(0, n))
}
export function MaskEditor({ file, inputUrl, masks, update }) {
  const [page, setPage] = useState(1),
    [preview, setPreview] = useState(null),
    [error, setError] = useState('')
  const [draft, setDraft] = useState(null),
    start = useRef(null)
  const pdf = file.type === 'application/pdf'
  useEffect(() => {
    if (!pdf) return
    const ctrl = new AbortController()
    setPreview(null)
    setError('')
    import('../engine/reader.js')
      .then((m) => m.pagePreview(file, page, ctrl.signal))
      .then((data) => {
        if (!ctrl.signal.aborted) setPreview({ ...data, page })
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e.message)
      })
    return () => ctrl.abort()
  }, [file, page, pdf])
  function point(e) {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      x: bound((e.clientX - r.x) / r.width),
      y: bound((e.clientY - r.y) / r.height),
    }
  }
  function box(e) {
    const a = start.current,
      b = point(e)
    return {
      page,
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.abs(a.x - b.x),
      h: Math.abs(a.y - b.y),
    }
  }
  const src = pdf ? (preview?.page === page ? preview.src : null) : inputUrl
  const visible = masks.filter((m) => m.page === page)
  if (error) return <p className="alert">{error}</p>
  if (!src) return <div className="progress-line">Rendering page…</div>
  const removeLast = () =>
    update({ masks: masks.filter((m) => m !== visible.at(-1)) })
  return (
    <div className="redaction-editor">
      <div className="mini-toolbar">
        <button
          className="icon-button"
          aria-label="Previous page"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        Page {page} of {preview?.count || 1}
        <button
          className="icon-button"
          aria-label="Next page"
          disabled={!preview || page === preview.count}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight size={16} />
        </button>
        <button
          className="chip"
          disabled={!visible.length}
          onClick={removeLast}
        >
          <Undo2 size={14} />
          Undo
        </button>
      </div>
      <div
        className="mask-frame"
        onPointerDown={(e) => {
          if (!e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          start.current = point(e)
        }}
        onPointerMove={(e) => {
          if (start.current && e.isPrimary) setDraft(box(e))
        }}
        onPointerUp={(e) => {
          if (!start.current || !e.isPrimary) return
          const item = box(e)
          if (item.w > 0.001 && item.h > 0.001)
            update({ masks: [...masks, item] })
          start.current = null
          setDraft(null)
        }}
        onPointerCancel={() => {
          start.current = null
          setDraft(null)
        }}
      >
        <img draggable="false" alt="Draw redactions on this page" src={src} />
        {[...visible, draft].filter(Boolean).map((m, i) => (
          <i
            key={i}
            style={{
              left: m.x * 100 + '%',
              top: m.y * 100 + '%',
              width: m.w * 100 + '%',
              height: m.h * 100 + '%',
              opacity: m === draft ? 0.65 : 1,
            }}
          />
        ))}
      </div>
      <p>
        Drag over each detail to cover it. Zoom your browser for small text.
      </p>
    </div>
  )
}

export function PageManager({ files, update, order, onLoading }) {
  const [message, setMessage] = useState(''),
    [revision, setRevision] = useState(0)
  const dragging = useRef(null)
  useEffect(() => {
    const ctrl = new AbortController()
    const pages = []
    setMessage('Reading pages…')
    onLoading(true)
    update({ order: [] })
    import('../engine/reader.js')
      .then((m) =>
        m.previews(files, ctrl.signal, (page) => {
          if (ctrl.signal.aborted) return
          pages.push(page)
          setMessage('Reading page ' + pages.length + '…')
        }),
      )
      .then(() => {
        if (ctrl.signal.aborted) return
        update({ order: pages })
        setMessage('')
        onLoading(false)
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          setMessage(e.message)
          onLoading(false)
        }
      })
    return () => ctrl.abort()
  }, [files, revision])
  function move(from, to) {
    if (from === null || from === to) return
    const list = [...order],
      [item] = list.splice(from, 1)
    list.splice(to, 0, item)
    update({ order: list })
  }
  return (
    <div className="page-manager">
      <div className="mini-toolbar">
        <span>{message || order.length + ' selected · drag to reorder'}</span>
        <button
          className="text-button"
          onClick={() => setRevision((n) => n + 1)}
        >
          Restore pages
        </button>
      </div>
      <div className="page-grid">
        {order.map((p, i) => (
          <div
            className="page-tile"
            key={p.file + ':' + p.page}
            draggable
            onDragStart={() => (dragging.current = i)}
            onDragEnd={() => (dragging.current = null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              e.stopPropagation()
              move(dragging.current, i)
              dragging.current = null
            }}
          >
            <img
              src={p.src}
              alt={'Page ' + p.page + ' of ' + files[p.file].name}
              draggable="false"
              style={{ transform: 'rotate(' + (p.turn || 0) + 'deg)' }}
            />
            <small>
              {p.file + 1} · Page {p.page}
            </small>
            <div>
              <button
                className="icon-button"
                aria-label={'Move page ' + (i + 1) + ' earlier'}
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                <ArrowLeft size={14} />
              </button>
              <button
                className="icon-button"
                aria-label={'Rotate page ' + (i + 1)}
                onClick={() =>
                  update({
                    order: order.map((q, n) =>
                      n === i ? { ...q, turn: ((q.turn || 0) + 90) % 360 } : q,
                    ),
                  })
                }
              >
                <RotateCw size={14} />
              </button>
              <button
                className="icon-button"
                aria-label={'Delete page ' + (i + 1)}
                onClick={() =>
                  update({ order: order.filter((_, n) => i !== n) })
                }
              >
                <Trash2 size={14} />
              </button>
              <button
                className="icon-button"
                aria-label={'Move page ' + (i + 1) + ' later'}
                disabled={i === order.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
