import React, { useState, useEffect, useRef } from 'react'
import {
  LayoutGrid,
  Star,
  Clock3,
  Image as ImageIcon,
  PenLine,
  Files,
  ShieldCheck,
  Search,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Upload,
  BriefcaseBusiness,
  FolderArchive,
  BookOpen,
  ClipboardCheck,
  Coffee,
  X,
  Menu,
  FileText,
  Grid2X2,
  CornerDownLeft,
  PencilRuler,
} from 'lucide-react'
import {
  categories,
  tools,
  getTool,
  formatSize,
  accepts,
  matchesSearch,
} from '../registry.js'
import PresetLibrary, { FormPicker } from './Presets.jsx'
import {
  forms,
  getForm,
  getPreset,
  presets,
  presetsFor,
  requirements,
} from '../presets.js'
import { identify, extensionMatches } from '../engine/files.js'
import { brand } from '../brand.js'
import ToolArt from './ToolArt.jsx'
import Editor from './Editor.jsx'
import Modal from './Modal.jsx'

const presetHits = presets.map((p) => ({
  slug: p.id,
  name: p.portal + ' · ' + p.label,
  category: 'Preset',
  description: requirements(p),
  preset: p,
}))
const views = {
  workspace: 'Workspace',
  favorites: 'Favorites',
  recent: 'Recent exports',
  library: 'Tool library',
  privacy: 'Privacy',
  presets: 'Forms and presets',
}
const categoryIcons = [
  LayoutGrid,
  ImageIcon,
  PenLine,
  Files,
  BriefcaseBusiness,
  ClipboardCheck,
]
function routePreset() {
  const key = location.pathname.startsWith('/presets/')
    ? location.pathname.split('/')[2]
    : new URLSearchParams(location.search).get('preset')
  return getPreset(key)
}
function getView() {
  if (location.pathname.startsWith('/presets'))
    return routePreset()?.tool || 'presets'
  if (location.pathname.startsWith('/privacy')) return 'privacy'
  return (
    getTool(location.pathname.split('/')[2])?.slug ||
    (views[location.hash.slice(1)] ? location.hash.slice(1) : 'workspace')
  )
}
function savedList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}
function storeList(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}
function savedForm() {
  try {
    return getForm(localStorage.getItem('photosizekb.form'))?.key || ''
  } catch {
    return ''
  }
}
function storeForm(key) {
  try {
    if (key) localStorage.setItem('photosizekb.form', key)
    else localStorage.removeItem('photosizekb.form')
  } catch {}
}
// The remembered form's document for a tool, matching the type of a file
// that is being opened.
function formPreset(slug, key, incoming = []) {
  const form = getForm(key)
  if (!form || !getTool(slug)) return undefined
  const pdf = incoming[0] && incoming[0].type === 'application/pdf'
  const list = presetsFor(slug, form.documents).filter(
    (p) => !incoming[0] || (p.format === 'PDF') === pdf,
  )
  return list[0]
}
const isPlainClick = (e) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey

export default function Workbench({ initial, preset: initialPreset }) {
  const [preset, setPreset] = useState(getPreset(initialPreset))
  const [formKey, setFormKey] = useState('')
  const [revision, setRevision] = useState(0)
  const [collection, setCollection] = useState([])
  const [online, setOnline] = useState(true)
  const [offlineReady, setOfflineReady] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine)
      setOfflineReady(!!navigator.serviceWorker?.controller)
    }
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    navigator.serviceWorker?.addEventListener('controllerchange', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      navigator.serviceWorker?.removeEventListener('controllerchange', update)
    }
  }, [])
  const [view, setView] = useState(initial),
    [category, setCategory] = useState('All tools')
  const [favorites, setFavorites] = useState([]),
    [history, setHistory] = useState([])
  const [modal, setModal] = useState(''),
    [query, setQuery] = useState(''),
    [activeResult, setActiveResult] = useState(0)
  const [drawer, setDrawer] = useState(false),
    [dragging, setDragging] = useState(false)
  const [files, setFiles] = useState([]),
    [staged, setStaged] = useState(null),
    [error, setError] = useState('')
  const [keyHint, setKeyHint] = useState('Ctrl')
  const picker = useRef(null),
    depth = useRef(0),
    intakeId = useRef(0)
  const tool = getTool(view)
  const title = tool?.name || views[view]
  const targetPath = (id, p) => {
    if (p?.tool === id) return '/presets/' + p.id + '/'
    if (getTool(id)) return '/tools/' + id + '/' + (p ? '?preset=' + p.id : '')
    if (id === 'privacy' || id === 'presets') return '/' + id + '/'
    return id === 'workspace' ? '/' : '/#' + id
  }
  function rememberForm(key) {
    setFormKey(key)
    storeForm(key)
  }
  function replacePreset(id) {
    const p = getPreset(id)
    setPreset(p)
    window.history.replaceState({}, '', targetPath(view, p))
  }
  function openPreset(p, slug = p.tool, incoming = []) {
    nav(slug, incoming, 'All tools', p)
  }
  const nav = (id, incoming = [], filter = 'All tools', p) => {
    if (p) rememberForm(p.form)
    else p = formPreset(id, formKey, incoming)
    if (id === 'validator' && !p && incoming[0]?.type === 'application/pdf')
      p = presets.find((x) => x.format === 'PDF')
    intakeId.current++
    const path = targetPath(id, p)
    if (location.pathname + location.search + location.hash !== path)
      window.history.pushState({}, '', path)
    setRevision((v) => v + 1)
    setPreset(p)
    setView(id)
    setFiles(incoming)
    setCategory(filter)
    setDrawer(false)
    setModal('')
    setError('')
    setStaged(null)
    setDragging(false)
    depth.current = 0
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const sync = () => {
      const view = getView(),
        key = savedForm()
      // A preset link sets the form. Otherwise the saved form fills in the
      // tool's matching document.
      let p = routePreset()
      if (p) storeForm(p.form)
      else if ((p = formPreset(view, key)))
        window.history.replaceState({}, '', targetPath(view, p))
      setFormKey(p?.form || key)
      setView(view)
      setPreset(p)
      setRevision((v) => v + 1)
      setFiles([])
      setStaged(null)
      setDrawer(false)
      setModal('')
      setError('')
      setCategory('All tools')
      intakeId.current++
    }
    sync()
    setKeyHint(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl')
    setFavorites(savedList('photosizekb.stars').filter((id) => !!getTool(id)))
    setHistory(
      savedList('photosizekb.exports').filter(
        (item) => item && getTool(item.slug) && typeof item.name === 'string',
      ),
    )
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  useEffect(() => {
    document.title =
      (preset
        ? preset.portal + ' ' + preset.label + ' · ' + requirements(preset)
        : tool?.name || (view === 'workspace' ? brand.homeTitle : title)) +
      ' · ' +
      brand.name
  }, [view, preset])
  const star = (slug) =>
    setFavorites((prev) => {
      const next = prev.includes(slug)
        ? prev.filter((x) => x !== slug)
        : [...prev, slug]
      storeList('photosizekb.stars', next)
      return next
    })
  const record = (item) =>
    setHistory((prev) => {
      const next = [item, ...prev].slice(0, 20)
      storeList('photosizekb.exports', next)
      return next
    })
  const openSearch = () => {
    setQuery('')
    setActiveResult(0)
    setDrawer(false)
    setStaged(null)
    setModal('search')
  }
  function selectTool(batch) {
    const choices = tools.filter((t) => accepts(t, batch))
    if (choices.length === 1) return nav(choices[0].slug, batch)
    setStaged({ batch, choices })
    setModal('choose')
  }
  function collect(file) {
    if (
      collection.length >= 50 ||
      collection.reduce((n, f) => n + f.size, file.size) > 150 * 1024 * 1024
    ) {
      setError(
        'Your pack can hold up to 50 files and 150 MB. Open the pack to remove a file.',
      )
      window.scrollTo(0, 0)
      return
    }
    setCollection((prev) => [...prev, file])
    setModal('pack')
  }
  const receive = async (incoming) => {
    if (!incoming.length) return
    const id = ++intakeId.current
    setError('')
    try {
      const batch = Array.from(incoming)
      if (
        batch.length > 50 ||
        batch.some((f) => f.size > 50 * 1024 * 1024) ||
        batch.reduce((total, f) => total + f.size, 0) > 150 * 1024 * 1024
      )
        throw new Error(
          'Choose up to 50 files, under 50 MB each and 150 MB in total.',
        )
      const types = await Promise.all(batch.map(identify))
      if (id !== intakeId.current) return
      const normalized = batch.map((file, i) =>
        file.type === types[i]
          ? file
          : new File([file], file.name, {
              type: types[i],
              lastModified: file.lastModified,
            }),
      )
      if (tool) {
        const next = tool.multiple ? [...files, ...normalized] : normalized
        if (!tool.multiple && normalized.length > 1)
          throw new Error('Choose one file at a time for this tool.')
        if (
          next.length > 50 ||
          next.reduce((total, f) => total + f.size, 0) > 150 * 1024 * 1024
        )
          throw new Error('Choose up to 50 files and 150 MB in total.')
        if (tool.limit && next.length > tool.limit)
          throw new Error(
            'Use three signature images. Remove a file to replace it.',
          )
        if (!accepts(tool, next))
          throw new Error(
            tool.pdf
              ? 'Choose a PDF document.'
              : 'Choose a JPG, PNG, WebP, or HEIC image.',
          )
        if (
          tool.slug === 'validator' &&
          !preset &&
          normalized[0].type === 'application/pdf'
        ) {
          openPreset(
            presets.find((p) => p.format === 'PDF'),
            'validator',
            next,
          )
        } else setFiles(next)
      } else selectTool(normalized)
    } catch (e) {
      if (id === intakeId.current) {
        setError(e.message)
        window.scrollTo(0, 0)
      }
    }
  }
  useEffect(() => {
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (modal === 'search') setModal('')
        else openSearch()
      }
      if (e.key === 'Escape') setDrawer(false)
    }
    const paste = (e) => {
      if (!modal && e.clipboardData?.files.length) {
        e.preventDefault()
        receive(e.clipboardData.files)
      }
    }
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
    }
  })
  const link = (e, id) => {
    if (isPlainClick(e)) {
      e.preventDefault()
      nav(id)
    }
  }
  function navButton(id, Icon, label, count) {
    return (
      <a
        className={'nav-item ' + (view === id ? 'selected' : '')}
        href={targetPath(id)}
        onClick={(e) => link(e, id)}
        aria-current={view === id ? 'page' : undefined}
      >
        <Icon size={18} />
        <span>{label}</span>
        {typeof count === 'number' && <small>{count}</small>}
      </a>
    )
  }
  function cards(list) {
    return (
      <div className="tool-grid">
        {list.map((t) => (
          <article className="tool-card" key={t.slug}>
            <a href={targetPath(t.slug)} onClick={(e) => link(e, t.slug)}>
              <ToolArt slug={t.slug} />
              <div className="card-body">
                <div
                  className={
                    'category-label cat-' + categories.indexOf(t.category)
                  }
                >
                  <i />
                  {t.category}
                </div>
                <div className="card-title">
                  <h3>{t.name}</h3>
                  <ArrowUpRight size={18} />
                </div>
                <p>{t.description}</p>
              </div>
            </a>
            <button
              className={
                'star-button ' +
                (favorites.includes(t.slug) ? 'is-starred' : '')
              }
              aria-pressed={favorites.includes(t.slug)}
              aria-label={
                (favorites.includes(t.slug) ? 'Remove ' : 'Save ') +
                t.name +
                ' ' +
                (favorites.includes(t.slug) ? 'from' : 'to') +
                ' favorites'
              }
              onClick={() => star(t.slug)}
            >
              <Star size={15} />
            </button>
          </article>
        ))}
      </div>
    )
  }
  const filtered = tools.filter(
    (t) => category === 'All tools' || category === t.category,
  )
  const searchHits = [...tools, ...presetHits].filter((t) =>
    matchesSearch(query, t.name + ' ' + t.category + ' ' + t.description),
  )
  function openHit(t) {
    const next = t.preset ? getTool(t.preset.tool) : t
    const carry = files.length && accepts(next, files) ? files : []
    if (t.preset) openPreset(t.preset, next.slug, carry)
    else nav(t.slug, carry)
  }
  useEffect(() => {
    if (modal === 'search')
      document
        .querySelector('.modal-results .focused')
        ?.scrollIntoView({ block: 'nearest' })
  }, [activeResult, query, modal])
  const browseLibrary = (filter = 'All tools') => nav('library', [], filter)
  return (
    <div
      className={'app-shell ' + (collapsed ? 'collapsed' : '')}
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes('Files') && !modal) {
          e.preventDefault()
          depth.current++
          setDragging(true)
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          depth.current = Math.max(0, depth.current - 1)
          if (!depth.current) setDragging(false)
        }
      }}
      onDrop={(e) => {
        e.preventDefault()
        if (!e.dataTransfer.files.length) return
        depth.current = 0
        setDragging(false)
        if (!modal) receive(e.dataTransfer.files)
      }}
    >
      <input
        ref={picker}
        className="visually-hidden"
        tabIndex={-1}
        type="file"
        aria-label="Choose local files"
        accept={
          tool?.pdf
            ? 'application/pdf,.pdf'
            : '.jpg,.jpeg,.png,.webp,.heic,.heif' +
              (!tool || tool.mixed ? ',.pdf' : '')
        }
        multiple={!tool || tool.multiple}
        onChange={(e) => {
          receive(e.target.files)
          e.target.value = ''
        }}
      />
      {drawer && (
        <button
          aria-label="Close navigation"
          className="drawer-scrim"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={'sidebar ' + (drawer ? 'open' : '')}>
        <a className="brand" href="/" onClick={(e) => link(e, 'workspace')}>
          <img src="/icon.svg" alt="" />
          <span>
            PhotoSize<b>KB</b>
          </span>
        </a>
        <nav aria-label="Main navigation">
          <div className="nav-label">Workspace</div>
          {navButton('workspace', LayoutGrid, 'Overview')}
          {navButton('library', PencilRuler, 'Tool library')}
          {navButton('presets', BookOpen, 'Forms', forms.length)}
          {navButton('favorites', Star, 'Favorites', favorites.length)}
          {navButton('recent', Clock3, 'Recent exports')}
          <div className="nav-divider" />
          <div className="nav-label">Categories</div>
          {categories.slice(1).map((c, i) => {
            const Icon = categoryIcons[i + 1]
            return (
              <button
                key={c}
                className={
                  'nav-item ' +
                  (view === 'library' && category === c ? 'cat-active' : '')
                }
                onClick={() => browseLibrary(c)}
              >
                <Icon size={18} />
                <span>{c}</span>
              </button>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="nav-item pack-link"
            onClick={() => setModal('pack')}
          >
            <FolderArchive size={17} />
            My pack<small>{collection.length}</small>
          </button>
          <div className="privacy-panel">
            <div>
              <span className="status-dot" />
              <strong>Local processing</strong>
            </div>
            <p>0 bytes uploaded</p>
            {(!online || offlineReady) && (
              <p>{online ? 'Offline ready' : 'Working offline'}</p>
            )}
          </div>
          <a
            href="/privacy/"
            className="privacy-link"
            onClick={(e) => link(e, 'privacy')}
          >
            <ShieldCheck size={16} /> Privacy details <ChevronRight size={14} />
          </a>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="mobile-toggle icon-button"
              onClick={() => setDrawer(!drawer)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <button
              className="desktop-panel icon-button"
              aria-label="Toggle sidebar"
              onClick={() => setCollapsed((v) => !v)}
            >
              <LayoutGrid size={16} />
            </button>
            <a href="/" onClick={(e) => link(e, 'workspace')}>
              {brand.name}
            </a>
            <ChevronRight size={13} />
            <b>{view === 'workspace' ? 'Overview' : title}</b>
          </div>
          <div className="header-actions">
            <a
              className="coffee-button"
              href={brand.support}
              target="_blank"
              rel="noreferrer"
              aria-label="Buy me a coffee (opens in a new tab)"
            >
              <Coffee size={15} />
              <span>Buy me a coffee</span>
            </a>
            {collection.length > 0 && (
              <button className="chip" onClick={() => setModal('pack')}>
                <FolderArchive size={14} />
                {collection.length}
              </button>
            )}
            <button
              aria-label="Find a tool"
              className="search-trigger"
              onClick={openSearch}
            >
              <Search size={15} />
              <span>Find a tool…</span>
              <kbd>{keyHint} K</kbd>
            </button>
          </div>
        </header>
        <main className="content">
          {view === 'presets' && <PresetLibrary open={openPreset} />}
          {error && (
            <div role="alert" className="alert">
              {error}
              <button aria-label="Dismiss error" onClick={() => setError('')}>
                <X size={16} />
              </button>
            </div>
          )}
          {view === 'workspace' && (
            <>
              <div className="page-heading">
                <div className="eyebrow">
                  <span className="status-dot" />0 bytes uploaded
                </div>
                <h1>
                  Resize to the exact KB<span className="heading-dot">.</span>
                </h1>
                <p>
                  Photos, signatures, and PDFs sized for exam, job, and visa
                  forms, right in your browser.
                </p>
              </div>
              <FormPicker
                value={formKey}
                onChange={rememberForm}
                open={openPreset}
              />
              <section
                className="intake"
                aria-label="File drop zone"
                onClick={(e) => {
                  if (!e.target.closest('button')) picker.current.click()
                }}
              >
                <div className="intake-border" />
                <div className="intake-copy">
                  <div className="hero-icon">
                    <Upload size={21} />
                  </div>
                  <h2>Drop your files here</h2>
                  <p>We’ll match them with the right tool.</p>
                  <div className="intake-actions">
                    <button
                      className="button primary"
                      onClick={() => picker.current.click()}
                    >
                      <Upload size={16} />
                      Choose files
                    </button>
                    <span>
                      or paste <kbd>{keyHint} V</kbd>
                    </span>
                  </div>
                  <div className="formats">
                    JPG <i /> PNG <i /> WEBP <i /> HEIC <i /> PDF
                  </div>
                </div>
                <div className="hero-art">
                  <img src="/art/folder.webp" alt="" fetchPriority="high" />
                </div>
              </section>
            </>
          )}
          {(view === 'workspace' || view === 'library') && (
            <section
              className={
                'library ' + (view === 'library' ? 'full-library' : '')
              }
            >
              <div className="section-title">
                {view === 'library' ? (
                  <h1>Tool library</h1>
                ) : (
                  <h2>
                    Tool library{' '}
                    <span className="count-label">{filtered.length}</span>
                  </h2>
                )}
                <a
                  href="/presets/"
                  className="presets-link"
                  onClick={(e) => link(e, 'presets')}
                >
                  <BookOpen size={15} />
                  {forms.length} forms
                  <ArrowRight size={14} />
                </a>
              </div>
              <div className="filter-row" aria-label="Filter tools">
                {categories.map((c, i) => {
                  const Icon = i === 0 ? Grid2X2 : categoryIcons[i]
                  return (
                    <button
                      aria-pressed={category === c}
                      key={c}
                      className={'chip ' + (category === c ? 'active' : '')}
                      onClick={() => setCategory(c)}
                    >
                      <Icon size={14} />
                      {c}
                    </button>
                  )
                })}
              </div>
              {cards(filtered)}
            </section>
          )}
          {view === 'favorites' && (
            <>
              <div className="page-heading">
                <h1>Favorites</h1>
                <p>Your saved tools on this device.</p>
              </div>
              {favorites.length ? (
                cards(tools.filter((t) => favorites.includes(t.slug)))
              ) : (
                <div className="empty">
                  <Star />
                  <h2>No favorites yet</h2>
                  <p>Use the star on a tool to save it here.</p>
                  <button
                    className="button primary"
                    onClick={() => browseLibrary()}
                  >
                    Browse tools <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}
          {view === 'recent' && (
            <>
              <div className="page-heading">
                <h1>Recent exports</h1>
                <p>
                  The last 20 downloads from this browser. Only filenames and
                  export details are saved.
                </p>
              </div>
              {history.length ? (
                <div className="history-list">
                  {history.map((item, i) => (
                    <div className="history-item" key={item.time + '-' + i}>
                      <FileText />
                      <div>
                        <strong>{item.name}</strong>
                        <small>
                          {formatSize(item.size)} ·{' '}
                          {new Date(item.time).toLocaleString()}
                        </small>
                      </div>
                      <button className="chip" onClick={() => nav(item.slug)}>
                        {getTool(item.slug)?.name}
                        <ArrowUpRight size={14} />
                      </button>
                    </div>
                  ))}
                  <button
                    className="text-button"
                    onClick={() => {
                      setHistory([])
                      storeList('photosizekb.exports', [])
                    }}
                  >
                    Clear export history
                  </button>
                </div>
              ) : (
                <div className="empty">
                  <Clock3 />
                  <h2>No exports yet</h2>
                  <p>Downloaded results will appear here.</p>
                  <button
                    className="button primary"
                    onClick={() => nav('workspace')}
                  >
                    Go to workspace <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}
          {view === 'privacy' && (
            <>
              <div className="page-heading">
                <div className="eyebrow">
                  <ShieldCheck size={14} />
                  On-device processing
                </div>
                <h1>Your files stay here.</h1>
                <p>
                  PhotoSizeKB reads, edits, and exports your files in this
                  browser.
                </p>
              </div>
              <article className="privacy-article">
                <h2>What gets stored</h2>
                <p>
                  Selected files and processed previews live in tab memory.
                  Files added to My pack stay available across tools until
                  removed or the tab reloads or closes. Downloads go to your
                  browser’s download location.
                </p>
                <p>
                  Favorites, the form you are applying for, and the last 20
                  export records are saved in this browser. Records contain the
                  output name, tool, size, and time. You can clear them from
                  Recent exports.
                </p>
                <h2>Working offline</h2>
                <p>
                  On the first visit, PhotoSizeKB caches its code, fonts, and
                  sample artwork, about 6 MB, so every tool can reopen offline in
                  a browser that supports service workers. Form pages open from
                  the same cache. HEIC decoding and some PDF font and image
                  decoders are cached the first time a file needs them. With Data
                  Saver on, the site skips the offline download.
                </p>
                <h2>Support link</h2>
                <p>
                  The Buy me a coffee button is a plain link to
                  buymeacoffee.com that opens in a new tab. This site loads
                  nothing from it and sends it nothing, not even the page you
                  came from.
                </p>
                <h2>Check it yourself</h2>
                <ol>
                  <li>
                    Open your browser’s developer tools and select Network.
                  </li>
                  <li>
                    Open a tool. The browser loads its code and artwork from
                    this site.
                  </li>
                  <li>
                    Choose a file and process it. Look for an outgoing request
                    carrying the file. All conversion and download steps run on
                    your device.
                  </li>
                </ol>
              </article>
            </>
          )}
          {tool && (
            <Editor
              key={tool.slug + revision}
              saved={favorites.includes(tool.slug)}
              star={() => star(tool.slug)}
              collection={collection}
              collect={collect}
              handoff={(file) => selectTool([file])}
              openPreset={openPreset}
              preset={preset}
              replacePreset={replacePreset}
              rememberForm={rememberForm}
              tool={tool}
              files={files}
              setFiles={setFiles}
              choose={() => picker.current.click()}
              onExport={record}
              back={() => browseLibrary()}
            />
          )}
        </main>
      </div>
      {dragging && (
        <div className="drag-overlay">
          <div>
            <Upload size={32} />
            <h2>Drop to open files</h2>
          </div>
        </div>
      )}
      {modal === 'search' && (
        <Modal title="Find a tool" onClose={() => setModal('')}>
          <div className="modal-search">
            <Search size={19} />
            <input
              autoFocus
              placeholder="Search tools and presets…"
              aria-label="Search tools"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveResult(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setActiveResult((n) =>
                    Math.max(0, Math.min(n + 1, searchHits.length - 1)),
                  )
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActiveResult((n) => Math.max(n - 1, 0))
                }
                if (e.key === 'Enter' && searchHits[activeResult])
                  openHit(searchHits[activeResult])
              }}
            />
          </div>
          <div className="modal-results">
            {searchHits.map((t, i) => (
              <button
                key={t.slug}
                className={activeResult === i ? 'focused' : ''}

                onClick={() => openHit(t)}
              >
                <span>{t.name}</span>
                <small>{t.category}</small>
                <CornerDownLeft size={14} />
              </button>
            ))}
            {!searchHits.length && <p>No tools match “{query}”.</p>}
          </div>
        </Modal>
      )}
      {modal === 'pack' && (
        <Modal title="My application pack" onClose={() => setModal('')}>
          <p className="modal-note">
            Collect results in this tab, then name your files and download one
            ZIP.
          </p>
          <div className="pack-list">
            {collection.map((f, i) => (
              <div className="file-row" key={i}>
                <FileText size={16} />
                <div className="file-info">
                  <strong>{f.name}</strong>
                  <small>{formatSize(f.size)}</small>
                </div>
                <button
                  className="icon-button"
                  aria-label={'Remove ' + f.name}
                  onClick={() =>
                    setCollection((c) => c.filter((_, n) => n !== i))
                  }
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
          <div className="export-actions">
            <button
              className="button primary"
              onClick={() => nav('packager', collection)}
            >
              Open ZIP tool <ArrowRight size={14} />
            </button>
            <button className="chip" onClick={() => nav('workspace')}>
              Prepare another file
            </button>
          </div>
        </Modal>
      )}
      {modal === 'choose' && staged && (
        <Modal
          title="Choose a tool"
          onClose={() => {
            setModal('')
            setStaged(null)
          }}
        >
          <p className="modal-note">
            {staged.batch.length === 1
              ? staged.batch[0].name
              : staged.batch.length + ' files'}{' '}
            · {formatSize(staged.batch.reduce((total, f) => total + f.size, 0))}{' '}
            ·{' '}
            {[
              ...new Set(
                staged.batch.map((f) => f.type.split('/')[1].toUpperCase()),
              ),
            ].join(' / ')}
          </p>
          {staged.batch.some((file) => !extensionMatches(file)) && (
            <p className="format-note">
              The file extension differs from its contents. Tools use the
              detected format.
            </p>
          )}
          <div className="modal-results">
            {staged.choices.map((t) => (
              <button
                key={t.slug}
                onClick={() =>
                  nav(
                    t.slug,
                    staged.batch,
                    'All tools',
                    t.slug === 'validator' &&
                      preset?.format ===
                        (staged.batch[0].type === 'application/pdf'
                          ? 'PDF'
                          : 'JPEG')
                      ? preset
                      : undefined,
                  )
                }
              >
                <span>{t.name}</span>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}
