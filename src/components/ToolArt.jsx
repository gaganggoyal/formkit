import React from 'react'
import {
  ArrowRight,
  Check,
  Image as ImageIcon,
  LockKeyhole,
  Search,
  ScanFace,
  ClipboardCheck,
  Archive,
  Minimize2,
  FileCheck2,
  PenLine,
} from 'lucide-react'

export const signaturePath =
  'M6 47 C22 40 44 17 41 8 C38 -1 19 10 17 28 C13 52 35 48 46 31 C52 21 51 18 46 25 C38 39 34 55 38 54 C44 52 61 19 63 23 C65 28 48 45 55 45 C61 45 68 32 71 34 C73 38 65 44 69 44 L81 36 C80 44 89 42 96 37 C111 28 115 26 110 32 C104 39 101 42 107 43 C118 43 134 33 147 34 M38 53 Q92 44 147 40'
function Signature() {
  return (
    <svg className="signature-mark" viewBox="0 0 154 62">
      <path
        d={signaturePath}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function Sheet({ back = false }) {
  return (
    <div className={'pdf-sheet ' + (back ? 'rear' : 'front')}>
      <i className="dogear" />
      <b>PDF</b>
      <i className="print-lines" />
      <i className="print-lines short" />
    </div>
  )
}
function Handles() {
  return ['tl', 'tr', 'bl', 'br'].map((c) => (
    <i key={c} className={'handle ' + c} />
  ))
}
const scenes = {
  'compress-pdf': [Minimize2, '200 KB', 'sage'],
  'passport-photo': [ScanFace, '', 'blue'],
  'triple-signature-maker': [PenLine, '', 'gold'],
  'pdf-password': [LockKeyhole, 'PDF', 'rose'],
  declaration: [PenLine, '', 'lilac'],
  redactor: [Check, '', 'blue'],
  'ats-checker': [FileCheck2, 'CV', 'lilac'],
  metadata: [Search, 'CV', 'sage'],
  validator: [ClipboardCheck, '', 'blue'],
  packager: [Archive, 'ZIP', 'gold'],
}
function DocumentArt({ slug }) {
  const spec = scenes[slug]
  if (!spec) return null
  const [Icon, tag] = spec
  if (slug === 'passport-photo')
    return (
      <div className="id-shot">
        <img src="/art/portrait-thumb.webp" alt="" />
        <Handles />
        <i />
      </div>
    )
  if (slug === 'triple-signature-maker')
    return (
      <div className="ink-stack">
        <Signature />
        <Signature />
        <Signature />
      </div>
    )
  if (slug === 'packager')
    return (
      <div className="zip-folder">
        <span>ZIP</span>
        <i />
      </div>
    )
  return (
    <>
      <div className="doc-illustration">
        {slug === 'validator' ? (
          <ClipboardCheck size={44} />
        ) : (
          <>
            <b>{tag}</b>
            <i />
            <i />
            <i />
            <i />
            <i />
          </>
        )}
        {slug === 'declaration' && <Signature />}
      </div>
      {slug === 'redactor' ? (
        <div className="marker-pen" />
      ) : (
        <div className="doc-action">
          <Icon size={23} />
        </div>
      )}
    </>
  )
}
export default function ToolArt({ slug }) {
  return (
    <div
      className={'tool-art art-' + slug + ' ' + (scenes[slug]?.[2] || '')}
      aria-hidden="true"
    >
      <div className="art-scene">
        <DocumentArt slug={slug} />
        {slug === 'photo-resizer' && (
          <>
            <div className="mountain-print">
              <img src="/art/alpine-thumb.webp" alt="" />
              <Handles />
            </div>
            <span className="measure">200 × 230 px</span>
          </>
        )}
        {slug === 'signature-cleaner' && (
          <>
            <div className="ink-paper">
              <Signature />
              <i className="ink-baseline" />
            </div>
            <div className="pen">
              <i />
              <b />
            </div>
          </>
        )}
        {slug === 'merge-pdf' && (
          <>
            <Sheet back />
            <Sheet />
            <span className="link-pages">
              <ArrowRight size={14} />
            </span>
          </>
        )}
        {slug === 'jpeg-converter' && (
          <>
            <div className="format-card format-back">
              <ImageIcon />
              PNG
            </div>
            <div className="format-card format-front">
              <img alt="" src="/art/alpine-thumb.webp" />
              <b>JPG</b>
            </div>
          </>
        )}
        {slug === 'name-date-photo-maker' && (
          <div className="stamped-photo">
            <img src="/art/portrait-thumb.webp" alt="" />
            <b>A. SHARMA</b>
            <small>12 · 06 · 2025</small>
          </div>
        )}
        {slug === 'images-to-pdf' && (
          <>
            <div className="bundle-one" />
            <div className="bundle-two">
              <img src="/art/alpine-thumb.webp" alt="" />
            </div>
            <span className="bundle-pdf">
              <Check size={12} /> PDF
            </span>
          </>
        )}
      </div>
    </div>
  )
}
