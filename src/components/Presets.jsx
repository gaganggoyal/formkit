import React, { useState } from 'react'
import {
  Search,
  ArrowUpRight,
  ArrowRight,
  ExternalLink,
  ClipboardCheck,
  ClipboardList,
} from 'lucide-react'
import { matchesSearch } from '../registry.js'
import {
  forms,
  formCategories,
  getForm,
  getPreset,
  presets,
  presetsFor,
  requirements,
} from '../presets.js'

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

function FormOptions({ list }) {
  return formCategories.map((category) => {
    const group = list.filter((f) => f.category === category)
    return (
      group.length > 0 && (
        <optgroup key={category} label={category}>
          {group.map((f) => (
            <option key={f.key} value={f.key}>
              {f.name}
            </option>
          ))}
        </optgroup>
      )
    )
  })
}

// The form fills in the document's specification. Switching forms keeps the
// same kind of document, such as the signature, when the new form has one.
export function FormSelect({ value, tool, onPick }) {
  const current = getPreset(value)
  const choices = presetsFor(tool)
  const available = forms.filter((f) => choices.some((p) => p.form === f.key))
  function pickForm(key) {
    if (!key) return onPick('')
    const options = choices.filter((p) => p.form === key)
    onPick((options.find((p) => p.label === current?.label) || options[0]).id)
  }
  return (
    <>
      <label>
        Form
        <select
          value={current?.form || ''}
          onChange={(e) => pickForm(e.target.value)}
        >
          {tool !== 'validator' && <option value="">Custom settings</option>}
          <FormOptions list={available} />
        </select>
      </label>
      {current && (
        <label>
          Document
          <select value={current.id} onChange={(e) => onPick(e.target.value)}>
            {choices
              .filter((p) => p.form === current.form)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
          </select>
        </label>
      )}
    </>
  )
}

// Lists every upload of the chosen form with its size and a shortcut to the
// tool that prepares it.
export function FormPicker({ value, onChange, open }) {
  const form = getForm(value)
  return (
    <section className="edit-panel form-picker" aria-label="Form requirements">
      <div className="form-picker-bar">
        <ClipboardList size={18} />
        <label htmlFor="form-picker">Applying for</label>
        <select
          id="form-picker"
          value={form?.key || ''}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Choose a form…</option>
          <FormOptions list={forms} />
        </select>
      </div>
      {form && (
        <>
          <ul className="form-docs">
            {form.documents.map((p) => (
              <li key={p.id}>
                <div>
                  <strong>{p.label}</strong>
                  <small>{requirements(p)}</small>
                </div>
                <div className="form-doc-actions">
                  <button
                    className="button primary"
                    onClick={() => open(p)}
                    aria-label={
                      (p.tool === 'validator' ? 'Check ' : 'Prepare ') +
                      p.label
                    }
                  >
                    {p.tool === 'validator' ? 'Check' : 'Prepare'}
                    <ArrowRight size={14} />
                  </button>
                  {p.tool !== 'validator' && (
                    <button
                      className="chip"
                      onClick={() => open(p, 'validator')}
                      aria-label={'Check a ' + p.label.toLowerCase()}
                    >
                      <ClipboardCheck size={14} />
                      Check
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="form-picker-source">
            Sizes from the{' '}
            <a href={form.source} target="_blank" rel="noreferrer">
              official instructions <ExternalLink size={12} />
            </a>
            . Your choice applies to every tool until you change it.
          </p>
        </>
      )}
    </section>
  )
}

export default function Presets({ open }) {
  const [text, setText] = useState('')
  const [category, setCategory] = useState('')
  const results = presets.filter(
    (p) =>
      (!category || p.category === category) &&
      matchesSearch(text, p.portal + ' ' + p.label + ' ' + requirements(p)),
  )
  return (
    <>
      <div className="page-heading">
        <h1>Forms and presets</h1>
        <p>
          Choose your form and document. Each preset links to the issuing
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
      <div className="filter-row" aria-label="Filter forms">
        {['', ...formCategories].map((c) => (
          <button
            key={c || 'all'}
            aria-pressed={category === c}
            className={'chip ' + (category === c ? 'active' : '')}
            onClick={() => setCategory(c)}
          >
            {c || 'All forms'}
          </button>
        ))}
      </div>
      <div className="preset-groups">
        {forms
          .filter((f) => results.some((p) => p.form === f.key))
          .map((f) => (
            <section className="edit-panel" key={f.key}>
              <div className="panel-header">
                <h2>{f.name}</h2>
                <small>{f.category}</small>
              </div>
              {results
                .filter((p) => p.form === f.key)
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
                        aria-label={'Check ' + f.name + ' ' + p.label}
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
          <button
            className="text-button"
            onClick={() => {
              setText('')
              setCategory('')
            }}
          >
            Show all presets
          </button>
        </div>
      )}
    </>
  )
}
