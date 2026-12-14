import { useState } from 'react';
import { motion } from 'motion/react';
import { getPlan, jobs } from '../api.ts';
import { jobIcon, jobTone, toneClass } from '../format.ts';
import { go } from '../route.ts';
import { Badge, Button, Icon, IconButton } from '../components/ui.tsx';

const blockCols: [number, number][] = [[40, 170], [240, 210], [480, 190], [700, 180], [910, 170]];
const blockRows: [number, number][] = [[36, 120], [186, 150], [366, 170], [566, 145], [741, 125]];
const roads: [string, number][] = [
  ['M 0 171 L 1120 171', 14], ['M 0 351 L 1120 351', 16], ['M 0 551 L 1120 551', 14], ['M 0 726 L 1120 726', 12],
  ['M 225 0 L 225 900', 14], ['M 465 0 L 465 900', 16], ['M 685 0 L 685 900', 14], ['M 895 0 L 895 900', 12],
  ['M 110 0 L 465 351 L 895 551', 10], ['M 685 171 L 960 351 L 960 726', 10],
];
const planned = ['M 80 171 L 465 171', 'M 685 171 L 685 551', 'M 225 551 L 580 551'];

export function MapPage() {
  const [zoom, setZoom] = useState(1);
  const plan = getPlan();

  return (
    <div className="flex min-h-screen flex-1">
      <div className="flex flex-1 p-6">
      <div className="relative flex-1 overflow-hidden rounded-lg border border-outline-variant shadow-card">
        <motion.svg
          viewBox="0 0 1120 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 block h-full w-full select-none"
          style={{ originX: 0.41, originY: 0.39 }}
          animate={{ scale: zoom }}
          transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
          role="img"
          aria-label="Şehir sokak haritası"
        >
          <rect width="1120" height="900" fill="#EFEFF3" />
          <g fill="#E6E6EB">
            {blockRows.flatMap(([y, h]) => blockCols.map(([x, w]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="8" />))}
          </g>
          <g fill="#E3ECE5">
            <rect x="248" y="194" width="194" height="134" rx="8" />
            <rect x="708" y="574" width="164" height="129" rx="8" />
          </g>
          <g stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {roads.map(([d, w]) => <path key={d} d={d} strokeWidth={w} />)}
          </g>
          <g strokeLinecap="round" fill="none">
            {planned.map((d) => <path key={d} d={d} stroke="#FF9500" strokeOpacity="0.72" strokeWidth="8" />)}
          </g>
          <g className="cursor-pointer" onClick={() => go('plan')}>
            <path d="M 225 351 L 685 351" stroke="#007AFF" strokeOpacity="0.22" strokeWidth="18" strokeLinecap="round" />
            <path d="M 225 351 L 685 351" stroke="#007AFF" strokeWidth="9" strokeLinecap="round" />
            <circle cx="225" cy="351" r="6" fill="#FFFFFF" stroke="#007AFF" strokeWidth="3" />
            <circle cx="685" cy="351" r="6" fill="#FFFFFF" stroke="#007AFF" strokeWidth="3" />
          </g>
          <g fontFamily="Inter, sans-serif" fontSize="12" fontWeight="500" fill="#5D5E60">
            <text x="195" y="156">Cumhuriyet Cd.</text>
            <text x="700" y="300">Ihlamur Sk.</text>
            <text x="330" y="536">Atatürk Blv.</text>
            <text x="480" y="110" fill="#8A8B90">Güneş Mah.</text>
            <text x="305" y="266" fill="#5D7262">Kültür Parkı</text>
          </g>
          <g transform="translate(382, 304)">
            <rect width="146" height="32" rx="16" fill="#007AFF" />
            <text x="73" y="20" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="13" fontWeight="600" fill="#FFFFFF">
              Örnek Sokak
            </text>
          </g>
        </motion.svg>

        <div className="glass absolute top-4 left-4 z-10 flex items-center gap-4 rounded-lg border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
          <h1 className="text-title-md">Harita</h1>
          <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
          <span className="text-body-sm text-on-surface-variant tabular-nums">4 planlı sokak</span>
        </div>

        <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2">
          <div className="glass flex items-center gap-4 rounded border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
            <span className="flex items-center gap-1 text-label-sm">
              <span className="inline-block h-1.5 w-3 rounded-full bg-accent" aria-hidden="true" />
              Seçili sokak
            </span>
            <span className="flex items-center gap-1 text-label-sm text-on-surface-variant">
              <span className="inline-block h-1.5 w-3 rounded-full bg-[#FF9500]" aria-hidden="true" />
              Planlı çalışma
            </span>
          </div>
          <IconButton icon="add" label="Yakınlaştır" disabled={zoom >= 2} onClick={() => setZoom((z) => Math.min(2, z + 0.25))} />
          <IconButton icon="remove" label="Uzaklaştır" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.25))} />
          <IconButton icon="my_location" label="Seçili sokağa ortala" onClick={() => setZoom(1.5)} />
        </div>
      </div>
      </div>

      <section aria-label="Seçili sokak detayları" className="z-10 flex w-[380px] shrink-0 flex-col p-6 pl-0">
        <div className="flex flex-1 flex-col justify-between gap-6 rounded-lg border border-outline-variant bg-surface p-6 shadow-card">
          <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-1 border-b border-outline-variant pb-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-headline-md">Örnek Sokak</h2>
                <Badge tone="accent">{jobs.length} iş</Badge>
              </div>
              <p className="text-body-sm text-on-surface-variant tabular-nums">Merkez Bölge · Toplam {plan.finishDay} gün</p>
            </header>
            <div className="flex flex-col gap-2">
              <h3 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Planlı İşler</h3>
              <div className="flex flex-col gap-2">
                {jobs.map((j) => (
                  <article key={j.id} className="flex flex-col gap-2 rounded border border-outline-variant bg-surface p-4 shadow-tile">
                    <header className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Icon name={jobIcon(j)} className={`text-[18px] ${toneClass[jobTone(j)].text}`} />
                        <h4 className="truncate text-title-md">{j.type}</h4>
                      </div>
                      <span className="shrink-0 text-label-lg tabular-nums">{j.durationDays} gün</span>
                    </header>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-body-sm text-on-surface-variant">{j.agency}</p>
                      {j.urgent ? (
                        <Badge tone="danger">Acil</Badge>
                      ) : j.finalAsphalt ? (
                        <Badge tone="success">Son iş</Badge>
                      ) : (
                        <Badge tone="accent">Planlandı</Badge>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
          <div className="border-t border-outline-variant pt-4">
            <Button className="w-full" onClick={() => go('plan')}>
              Planı Gör
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
