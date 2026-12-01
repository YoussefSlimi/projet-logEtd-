import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'
import { Reveal } from './Reveal'

/* Contenus de maquette, explicitement signalés comme fictifs : ils servent à tester la mise en page. */

const BAR_VALUES = [42, 58, 51, 74, 66, 88]
const LINE_VALUES = [18, 24, 21, 35, 42, 39]
const MIX = [
  { key: 'demoStudio', value: 45, color: '#D6A64C' },
  { key: 'demoRoom', value: 30, color: '#9BB7CC' },
  { key: 'demoFlat', value: 25, color: '#CFC7B8' },
]

/** Barres avec une face, un dessus et un côté : volume simple, sans dépendance 3D. */
function DemoBars({ label }: { label: string }) {
  const max = Math.max(...BAR_VALUES)
  const depth = 7
  return (
    <svg className="demo-chart-svg" viewBox="0 0 260 150" role="img" aria-label={label}>
      <defs>
        <linearGradient id="demo-bar-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--demo-chart-hi)" />
          <stop offset="100%" stopColor="var(--demo-chart-lo)" />
        </linearGradient>
        <linearGradient id="demo-bar-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--demo-chart-hi)" />
          <stop offset="100%" stopColor="var(--gold)" />
        </linearGradient>
        <filter id="demo-bar-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.35" />
        </filter>
      </defs>

      <g stroke="currentColor" strokeOpacity="0.2" strokeWidth="1">
        <path d="M8 118H252 M18 128H262 M8 118 18 128 M252 118 262 128" fill="none" />
      </g>
      <g filter="url(#demo-bar-shadow)">
        {BAR_VALUES.map((value, index) => {
          const height = (value / max) * 76
          const x = 16 + index * 40
          const y = 116 - height
          const width = 22
          return (
            <g key={index}>
              <path
                d={`M${x + width} ${y} L${x + width + depth} ${y - depth} L${x + width + depth} ${y + height - depth} L${x + width} ${y + height} Z`}
                fill="var(--demo-chart-side)"
              />
              <rect x={x} y={y} width={width} height={height} rx="3" fill="url(#demo-bar-face)" />
              <path
                d={`M${x} ${y} L${x + depth} ${y - depth} L${x + width + depth} ${y - depth} L${x + width} ${y} Z`}
                fill="url(#demo-bar-top)"
              />
              <text x={x + width / 2} y="140" textAnchor="middle" fontSize="10" fill="currentColor">
                {String(index + 1).padStart(2, '0')}
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}

/** Anneau doublé : une courbe arrière sombre donne l'épaisseur, l'avant garde les couleurs. */
function DemoDonut({ label, names }: { label: string; names: Record<string, string> }) {
  let offset = 0
  return (
    <svg className="demo-chart-svg" viewBox="0 0 200 150" role="img" aria-label={label}>
      <defs>
        {MIX.map((slice, index) => (
          <linearGradient key={slice.key} id={`demo-donut-${index}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={slice.color} />
            <stop offset="100%" stopColor="var(--demo-chart-side)" />
          </linearGradient>
        ))}
        <filter id="demo-donut-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="3" floodColor="#000000" floodOpacity="0.35" />
        </filter>
      </defs>

      <ellipse cx="100" cy="128" rx="50" ry="7" fill="var(--demo-chart-side)" opacity="0.35" />
      <g transform="rotate(-90 100 64) translate(0 8)" opacity="0.65">
        {MIX.map((slice) => {
          const dash = `${slice.value} ${100 - slice.value}`
          const circle = (
            <circle
              key={`back-${slice.key}`}
              cx="100"
              cy="64"
              r="42"
              fill="none"
              stroke="var(--demo-chart-side)"
              strokeWidth="18"
              pathLength={100}
              strokeDasharray={dash}
              strokeDashoffset={-offset}
            />
          )
          offset += slice.value
          return circle
        })}
      </g>

      {(() => {
        let frontOffset = 0
        return (
          <g transform="rotate(-90 100 64)" filter="url(#demo-donut-shadow)">
            {MIX.map((slice, index) => {
              const dash = `${slice.value - 0.6} ${100 - slice.value + 0.6}`
              const circle = (
                <circle
                  key={`front-${slice.key}`}
                  cx="100"
                  cy="64"
                  r="42"
                  fill="none"
                  stroke={`url(#demo-donut-${index})`}
                  strokeWidth="18"
                  pathLength={100}
                  strokeDasharray={dash}
                  strokeDashoffset={-frontOffset}
                />
              )
              frontOffset += slice.value
              return circle
            })}
          </g>
        )
      })()}

      <text x="100" y="68" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">100%</text>
      <g fontSize="9" fill="currentColor">
        {MIX.map((slice, index) => (
          <g key={`legend-${slice.key}`} transform={`translate(${12 + index * 62} 124)`}>
            <circle cx="5" cy="-3" r="4" fill={slice.color} />
            <text x="13" y="0">{names[slice.key]}</text>
          </g>
        ))}
      </g>
    </svg>
  )
}

/** Courbe avec aire dégradée, ombre portée et points en perles pour un rendu en relief. */
function DemoLine({ label }: { label: string }) {
  const max = Math.max(...LINE_VALUES)
  const points = LINE_VALUES.map((value, index) => ({ x: 16 + index * 42, y: 104 - (value / max) * 74 }))
  const line = points.map((point) => `${point.x},${point.y}`).join(' ')
  const shadow = points.map((point) => `${point.x},${point.y + 6}`).join(' ')
  const area = `M${points[0].x} 112 L${points.map((point) => `${point.x} ${point.y}`).join(' L')} L${points[points.length - 1].x} 112 Z`
  return (
    <svg className="demo-chart-svg" viewBox="0 0 260 150" role="img" aria-label={label}>
      <defs>
        <linearGradient id="demo-line-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.5" />
          <stop offset="100%" stopColor="var(--gold)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="demo-line-stroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--demo-chart-hi)" />
          <stop offset="100%" stopColor="var(--demo-chart-lo)" />
        </linearGradient>
        <radialGradient id="demo-line-dot" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="var(--gold)" />
          <stop offset="100%" stopColor="var(--demo-chart-lo)" />
        </radialGradient>
        <filter id="demo-line-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.4" />
        </filter>
      </defs>

      <g stroke="currentColor" strokeOpacity="0.18" strokeWidth="1">
        {[38, 68, 98].map((y) => <path key={y} d={`M10 ${y}H250`} fill="none" />)}
      </g>
      <path d={area} fill="url(#demo-line-area)" />
      <polyline points={shadow} fill="none" stroke="var(--demo-chart-side)" strokeOpacity="0.45" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <polyline
        points={line}
        fill="none"
        stroke="url(#demo-line-stroke)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#demo-line-shadow)"
      />
      {points.map((point, index) => (
        <circle key={index} cx={point.x} cy={point.y} r="4.5" fill="url(#demo-line-dot)" stroke="var(--demo-chart-hi)" strokeWidth="1" />
      ))}
      {points.map((point, index) => (
        <text key={`label-${index}`} x={point.x} y="136" textAnchor="middle" fontSize="10" fill="currentColor">
          {String(index + 1).padStart(2, '0')}
        </text>
      ))}
    </svg>
  )
}

export function DemoDescriptionSection() {
  const { t } = useTranslation()
  return (
    <Reveal as="section" id="about" className="showcase-section" aria-labelledby="demo-description-title">
      <div className="showcase-inner">
        <p className="showcase-eyebrow">{t('demoEyebrow')}</p>
        <h2 id="demo-description-title" className="showcase-title">{t('demoDescriptionTitle')}</h2>
        <p className="showcase-intro">{t('demoDescriptionIntro')}</p>
        <p className="demo-note">{t('demoDescriptionNote')}</p>

        <Reveal className="demo-charts" delay={120}>
          <article className="demo-chart-card">
            <h3>{t('demoChartVisits')}</h3>
            <DemoBars label={t('demoChartVisits')} />
          </article>
          <article className="demo-chart-card">
            <h3>{t('demoChartMix')}</h3>
            <DemoDonut label={t('demoChartMix')} names={{ demoStudio: t('demoStudio'), demoRoom: t('demoRoom'), demoFlat: t('demoFlat') }} />
          </article>
          <article className="demo-chart-card">
            <h3>{t('demoChartRequests')}</h3>
            <DemoLine label={t('demoChartRequests')} />
          </article>
        </Reveal>
      </div>
    </Reveal>
  )
}

export function DemoContactSection() {
  const { t } = useTranslation()
  const details = [
    { key: 'demoContactEmail', value: 'demoContactValueEmail', icon: '@' },
    { key: 'demoContactPhone', value: 'demoContactValuePhone', icon: '☎' },
    { key: 'demoContactAddress', value: 'demoContactValueAddress', icon: '◇' },
    { key: 'demoContactHours', value: 'demoContactValueHours', icon: '◷' },
  ]
  return (
    <Reveal as="section" id="contact" className="showcase-section" aria-labelledby="demo-contact-title">
      <div className="showcase-inner">
        <p className="showcase-eyebrow">{t('demoEyebrow')}</p>
        <h2 id="demo-contact-title" className="showcase-title">{t('demoContactTitle')}</h2>
        <p className="showcase-intro">{t('demoContactIntro')}</p>

        <Reveal className="demo-contact-grid" delay={100}>
          {details.map((detail) => (
            <article className="demo-contact-card" key={detail.key}>
              <span className="demo-contact-icon" aria-hidden="true">{detail.icon}</span>
              <span className="demo-contact-label">{t(detail.key)}</span>
              <span className="demo-contact-value">{t(detail.value)}</span>
            </article>
          ))}
        </Reveal>

        <Reveal className="demo-partners" delay={200}>
          <h3>{t('demoPartnersTitle')}</h3>
          <p>{t('demoPartnersIntro')}</p>
          <div className="demo-partner-grid">
            {['demoPartner1', 'demoPartner2', 'demoPartner3'].map((key, index) => (
              <div className="demo-partner" key={key}>
                <span className="demo-partner-mark" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span>{t(key)}</span>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </Reveal>
  )
}

/** URL absolue de l'APK : indispensable pour qu'un téléphone puisse scanner le QR code. */
function apkDownloadUrl() {
  const configured = import.meta.env.VITE_PUBLIC_URL?.replace(/\/+$/, '')
  if (configured) return `${configured}/downloads/logetd.apk`
  if (typeof window === 'undefined') return '/downloads/logetd.apk'
  return `${window.location.origin}/downloads/logetd.apk`
}

export function DemoMobileSection() {
  const { t } = useTranslation()
  const downloadUrl = apkDownloadUrl()

  return (
    <Reveal as="section" id="mobile-app" className="showcase-section demo-mobile-section" aria-labelledby="demo-mobile-title">
      <div className="showcase-inner demo-mobile-layout" dir="auto">
        <div className="demo-mobile-copy">
          <p className="showcase-eyebrow">{t('demoMobileEyebrow')}</p>
          <h2 id="demo-mobile-title" className="showcase-title">{t('demoMobileTitle')} <span>{t('demoMobileAccent')}</span></h2>
          <p className="showcase-intro">{t('demoMobileIntro')}</p>
          <ol className="demo-mobile-steps">
            <li className="demo-mobile-step">
              <span className="demo-mobile-step-index" aria-hidden="true">01</span>
              <p>{t('demoMobileStep1')}</p>
            </li>
            <li className="demo-mobile-step">
              <span className="demo-mobile-step-index" aria-hidden="true">02</span>
              <p>{t('demoMobileStep2')}</p>
            </li>
            <li className="demo-mobile-step">
              <span className="demo-mobile-step-index" aria-hidden="true">03</span>
              <p>{t('demoMobileStep3')}</p>
            </li>
          </ol>
          <div className="demo-mobile-actions">
            <a className="demo-mobile-download" href={downloadUrl} download="logetd.apk">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 3v11m0 0 4.2-4.2M12 14l-4.2-4.2M5 19h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{t('demoMobileDownload')}</span>
            </a>
            <div className="demo-mobile-availability">
              <span className="demo-mobile-availability-dot" />
              <span>{t('demoMobileAvailability')}</span>
            </div>
          </div>
          <p className="demo-mobile-note">{t('demoMobileNote')}</p>
        </div>

        <div className="demo-mobile-visual">
          <div className="demo-mobile-orbit" />
          <div className="demo-phone">
            <div className="demo-phone-camera" />
            <div className="demo-phone-screen">
              <div className="demo-phone-brand"><span className="demo-phone-brand-mark">L</span><span>logEtd</span><span className="demo-phone-avatar">L</span></div>
              <p className="demo-phone-greeting">{t('demoMobilePreviewGreeting')}</p>
              <p className="demo-phone-subtitle">{t('demoMobilePreviewSubtitle')}</p>
              <div className="demo-phone-search"><span aria-hidden="true">⌕</span>{t('demoMobilePreviewSearch')}</div>
              <div className="demo-phone-section"><strong>{t('demoMobilePreviewListings')}</strong><span>{t('demoMobilePreviewAll')}</span></div>
              <article className="demo-phone-listing">
                <div className="demo-phone-property demo-phone-property--one"><span>{t('demoMobilePreviewBadge')}</span></div>
                <div className="demo-phone-listing-copy"><strong>{t('demoMobilePreviewHouse')}</strong><span>{t('demoMobilePreviewLocation')}</span><b>{t('demoMobilePreviewPrice')}</b></div>
              </article>
              <article className="demo-phone-listing demo-phone-listing--second">
                <div className="demo-phone-property demo-phone-property--two" />
                <div className="demo-phone-listing-copy"><strong>{t('demoMobilePreviewRoom')}</strong><span>{t('demoMobilePreviewLocation')}</span></div>
              </article>
              <div className="demo-phone-tabs"><span>{t('demoMobilePreviewHome')}</span><span>{t('demoMobilePreviewSaved')}</span><span>{t('demoMobilePreviewAccount')}</span></div>
            </div>
          </div>

          <aside className="demo-qr-card">
            <div className="demo-qr-frame">
              <QRCodeSVG
                value={downloadUrl}
                size={168}
                level="M"
                bgColor="#FFFDF8"
                fgColor="#151616"
                title={t('demoMobileQrLabel')}
              />
            </div>
            <div className="demo-qr-copy">
              <strong>{t('demoMobileQrTitle')}</strong>
              <span>{t('demoMobileQrHint')}</span>
            </div>
          </aside>
        </div>
      </div>
    </Reveal>
  )
}
