import React from 'react'
import { ArrowRight, ArrowUpRight, ExternalLink } from 'lucide-react'
import { specParts } from '../presets.js'
import { examHref, examPages, getSizePage, hubs } from '../seo.js'

// A link to one of the site's pages. `go` opens it without a reload.
export function Go({ href, go, children, ...props }) {
  return (
    <a href={href} onClick={(e) => go(e, href)} {...props}>
      {children}
    </a>
  )
}

function LinkList({ title, links, go, compact }) {
  return (
    <section className="guide-section">
      <h2>{title}</h2>
      <ul className={'link-list ' + (compact ? 'compact' : '')}>
        {links.map((l) => (
          <li key={l.href}>
            <Go href={l.href} go={go}>
              <strong>{l.label}</strong>
              {l.detail && <small>{l.detail}</small>}
              <ArrowUpRight size={14} />
            </Go>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Faq({ items }) {
  return (
    <section className="guide-section faq">
      <h2>Questions</h2>
      {items.map(({ q, a }) => (
        <div className="faq-item" key={q}>
          <h3>{q}</h3>
          <p>{a}</p>
        </div>
      ))}
    </section>
  )
}

// The heading of a form's page, with a tab for each upload.
export function ExamHeading({ page, preset, go }) {
  const { form } = page
  return (
    <div className="page-heading editor-heading landing-heading">
      <div className="eyebrow">{page.eyebrow}</div>
      <h1>{page.h1}</h1>
      <p>{page.intro}</p>
      <nav className="doc-tabs" aria-label={form.short + ' uploads'}>
        {form.documents.map((d) => (
          <Go
            key={d.id}
            href={examHref(d)}
            go={go}
            className={d === preset ? 'active' : ''}
            aria-current={d === preset ? 'true' : undefined}
          >
            <strong>{d.label}</strong>
            <small>{specParts(d).size || d.format}</small>
          </Go>
        ))}
      </nav>
    </div>
  )
}

export function ExamGuide({ page, go }) {
  const { form } = page
  return (
    <div className="guide">
      <section className="guide-section">
        <h2>Official {form.short} upload sizes</h2>
        <div className="spec-table-wrap">
          <table className="spec-table">
            <thead>
              <tr>
                <th scope="col">Document</th>
                <th scope="col">Format</th>
                <th scope="col">File size</th>
                <th scope="col">Dimensions</th>
              </tr>
            </thead>
            <tbody>
              {page.table.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <Go href={row.href} go={go}>
                      {row.label}
                    </Go>
                  </th>
                  <td>{row.format}</td>
                  <td>{row.size || 'Not specified'}</td>
                  <td>{row.pixels || 'Not specified'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="guide-source">
          From the{' '}
          <a href={form.source} target="_blank" rel="noreferrer">
            official {form.name} instructions <ExternalLink size={12} />
          </a>
          . Check the latest notice before you submit.
        </p>
      </section>
      {page.notes.length > 0 && (
        <section className="guide-section">
          <h2>From the instructions</h2>
          <ul className="guide-list">
            {page.notes.map((note) => (
              <li key={note.text}>
                <strong>{note.label}:</strong> {note.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      {page.rejections.length > 0 && (
        <section className="guide-section">
          <h2>Common reasons uploads are rejected</h2>
          <ul className="guide-list">
            {page.rejections.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>
      )}
      <Faq items={page.faq} />
      {page.sizes.length > 0 && (
        <LinkList
          title={'KB sizes on the ' + form.short + ' form'}
          links={page.sizes}
          go={go}
          compact
        />
      )}
      {page.peers.length > 0 && (
        <LinkList title="Forms with the same sizes" links={page.peers} go={go} />
      )}
      <LinkList title="Tools for this form" links={page.tools} go={go} compact />
    </div>
  )
}

export function SizeHeading({ page }) {
  return (
    <div className="page-heading editor-heading landing-heading">
      <div className="eyebrow">{page.eyebrow}</div>
      <h1>{page.h1}</h1>
      <p>{page.intro}</p>
    </div>
  )
}

export function SizeGuide({ page, go }) {
  return (
    <div className="guide">
      <section className="guide-section">
        <h2>How it works</h2>
        <ol className="guide-steps">
          {page.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      {page.forms.length > 0 && (
        <LinkList
          title="Forms that ask for this size"
          links={page.forms}
          go={go}
        />
      )}
      <Faq items={page.faq} />
      <LinkList title="Related tools" links={page.tools} go={go} compact />
      <LinkList title="Other sizes" links={page.others} go={go} compact />
    </div>
  )
}

export function SizeHub({ go }) {
  const hub = hubs.kb
  return (
    <>
      <div className="page-heading">
        <h1>{hub.h1}</h1>
        <p>{hub.intro}</p>
      </div>
      <div className="size-groups">
        {hub.groups.map((group) => (
          <section className="edit-panel size-group" key={group.title}>
            <div className="panel-header">
              <h2>{group.title}</h2>
            </div>
            <ul className="link-list">
              {group.pages.map((p) => (
                <li key={p.slug}>
                  <Go href={p.path} go={go}>
                    <strong>{p.label}</strong>
                    <small>
                      {p.forms.length
                        ? p.forms
                            .slice(0, 3)
                            .map((f) => f.label)
                            .join(', ') +
                          (p.forms.length > 3
                            ? ' and ' + (p.forms.length - 3) + ' more'
                            : '')
                        : 'Any form'}
                    </small>
                    <ArrowUpRight size={14} />
                  </Go>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

const popular = [
  'resize-photo-to-20kb',
  'resize-photo-to-50kb',
  'resize-photo-to-100kb',
  'resize-photo-to-200kb',
  'resize-photo-20kb-to-50kb',
  'resize-signature-10kb-to-20kb',
  'compress-pdf-to-200kb',
  'compress-pdf-to-300kb',
].map(getSizePage)

// Links from the home page to the size and form pages.
export function Shortcuts({ go }) {
  return (
    <section className="shortcuts" aria-label="Sizes and forms">
      <div>
        <h2>Popular sizes</h2>
        <div className="chip-links">
          {popular.map((p) => (
            <Go className="chip" href={p.path} go={go} key={p.slug}>
              {p.label}
            </Go>
          ))}
          <Go className="text-button" href={hubs.kb.path} go={go}>
            All sizes <ArrowRight size={14} />
          </Go>
        </div>
      </div>
      <div>
        <h2>Forms</h2>
        <div className="chip-links">
          {examPages.map((p) => (
            <Go className="chip" href={p.path} go={go} key={p.path}>
              {p.form.short}
            </Go>
          ))}
        </div>
      </div>
    </section>
  )
}
