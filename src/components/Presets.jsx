import React, { useState } from 'react'
import {
  Search,
  ArrowUpRight,
  ExternalLink,
  ClipboardCheck,
} from 'lucide-react'
import { matchesSearch } from '../registry.js'
import { presets, requirements } from '../presets.js'

export function Source({ preset }) {
  return (
    <div className="source">
      <strong>
        {preset.portal} · {preset.label}
      </strong>
      <p>{requirements(preset)}</p>
      {preset.note && <p>{preset.note}</p>}
      <a href={preset.source} target="_blank" rel="noreferrer">
        Official instructions <ExternalLink size={12} />
      </a>
    </div>
  )
}
export function PresetSelect({ value, onPick, tool }) {
  const rows = presets.filter((p) => {
    if (tool === 'validator') return true
    if (tool === 'photo-resizer')
      return p.format === 'JPEG' && p.tool !== 'validator'
    if (tool === 'passport-photo') return p.coverage && p.tool !== 'validator'
    return p.tool === tool
  })
  return (
    <label>
      Preset
      <select value={value} onChange={(e) => onPick(e.target.value)}>
        {tool !== 'validator' && <option value="">Custom settings</option>}
        {[...new Set(rows.map((p) => p.portal))].map((name) => (
          <optgroup key={name} label={name}>
            {rows
              .filter((p) => p.portal === name)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.portal} · {p.label}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}
export default function Presets({ open }) {
  const [text, setText] = useState('')
  const results = presets.filter((p) =>
    matchesSearch(text, p.portal + ' ' + p.label + ' ' + requirements(p)),
  )
  return (
    <>
      <div className="page-heading">
        <h1>Application presets</h1>
        <p>
          Choose your notice and document. Each preset links to the issuing
          authority’s instructions.
        </p>
      </div>
      <div className="preset-search modal-search">
        <Search size={18} />
        <input
          type="search"
          placeholder="Search by exam, document, or file size…"
          aria-label="Filter presets"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div className="preset-groups">
        {[...new Set(results.map((p) => p.portal))].map((name) => (
          <section className="edit-panel" key={name}>
            <div className="panel-header">
              <h2>{name}</h2>
            </div>
            {results
              .filter((p) => p.portal === name)
              .map((p) => (
                <div className="preset-line" key={p.id}>
                  <a
                    href={'/presets/' + p.id + '/'}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                        e.preventDefault()
                        open(p)
                      }
                    }}
                  >
                    <strong>
                      {p.label} <ArrowUpRight size={14} />
                    </strong>
                    <small>{requirements(p)}</small>
                  </a>
                  {p.tool !== 'validator' && (
                    <button
                      className="chip"
                      onClick={() => open(p, 'validator')}
                      aria-label={'Check ' + name + ' ' + p.label}
                    >
                      <ClipboardCheck size={14} />
                      Check
                    </button>
                  )}
                </div>
              ))}
          </section>
        ))}
      </div>
      {!results.length && (
        <div className="empty">
          <h2>No matching presets</h2>
          <button className="text-button" onClick={() => setText('')}>
            Show all presets
          </button>
        </div>
      )}
    </>
  )
}
