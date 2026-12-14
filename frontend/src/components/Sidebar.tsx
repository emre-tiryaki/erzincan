import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Route } from '../route.ts';
import { Badge, Icon } from './ui.tsx';

const items: { route: Route; label: string; icon: string }[] = [
  { route: 'harita', label: 'Harita', icon: 'map' },
  { route: 'plan', label: 'Plan', icon: 'calendar_month' },
  { route: 'gecikme', label: 'Gecikme', icon: 'schedule' },
  { route: 'secenekler', label: 'Seçenekler', icon: 'tune' },
];

const KEY = 'sidebar-collapsed';
const spring = { type: 'spring', bounce: 0, duration: 0.35 } as const;

export function Sidebar({ route }: { route: Route }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === '1');
  useEffect(() => localStorage.setItem(KEY, collapsed ? '1' : '0'), [collapsed]);
  const [hint, setHint] = useState<{ label: string; x: number; y: number } | null>(null);

  // Collapsed only: name the item beside its icon on hover or keyboard focus.
  const hintProps = (label: string) => ({
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => show(label, e.currentTarget),
    onFocus: (e: React.FocusEvent<HTMLElement>) => show(label, e.currentTarget),
    onPointerLeave: () => setHint(null),
    onBlur: () => setHint(null),
  });
  const show = (label: string, el: HTMLElement) => {
    if (!collapsed) return;
    const r = el.getBoundingClientRect();
    setHint({ label, x: r.right + 10, y: r.top + r.height / 2 });
  };

  // Text stays in the layout while collapsed (no height jump) and fades out; the width clip hides it.
  const fade = `whitespace-nowrap transition-opacity duration-150 ${collapsed ? 'opacity-0' : 'opacity-100'}`;

  return (
    <motion.aside
      className="flex h-full shrink-0 flex-col justify-between overflow-hidden p-4"
      initial={false}
      animate={{ width: collapsed ? 76 : 256 }}
      transition={spring}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2 px-1.5 pt-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary text-white">
              <Icon name="layers" className="text-[18px]" />
            </div>
            <span className={`text-title-md tracking-tight ${fade}`} aria-hidden={collapsed}>
              Kazı Orkestratörü
            </span>
          </div>
          <div className={fade} aria-hidden={collapsed}>
            <Badge>Sentetik veri</Badge>
          </div>
        </div>

        <nav aria-label="Ana menü" className="flex flex-col gap-1">
          {items.map((it) => {
            const active = it.route === route;
            return (
              <a
                key={it.route}
                href={`#${it.route}`}
                aria-label={it.label}
                {...hintProps(it.label)}
                aria-current={active ? 'page' : undefined}
                className={`pressable relative flex items-center gap-2 rounded px-3 py-2.5 text-label-lg ${
                  active ? 'text-accent-text' : 'text-on-surface-variant hover:bg-black/5 hover:text-on-surface'
                }`}
              >
                {active && (
                  <motion.span layoutId="nav-active" className="absolute inset-0 rounded bg-accent-tint" transition={spring} />
                )}
                <Icon name={it.icon} fill={active} className="relative shrink-0 text-[20px]" />
                <span className={`relative ${fade}`}>{it.label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2 border-t border-black/10 px-0.5 pt-4">
        <button
          type="button"
          onClick={() => {
            setHint(null);
            setCollapsed((c) => !c);
          }}
          {...hintProps('Genişlet')}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Kenar çubuğunu genişlet' : 'Kenar çubuğunu daralt'}
          title={collapsed ? undefined : 'Daralt'}
          className="pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-on-surface-variant hover:bg-black/5 hover:text-on-surface focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          <Icon name={collapsed ? 'left_panel_open' : 'left_panel_close'} className="text-[20px]" />
        </button>
        <div className={`flex flex-1 items-center justify-between ${fade}`} aria-hidden={collapsed}>
          <span className="text-body-sm text-on-surface-variant">Bölge: Merkez</span>
          <span className="text-label-sm text-on-surface-variant tabular-nums">v1.0</span>
        </div>
      </div>

      <AnimatePresence>
        {hint && (
          // Fixed so the aside's width clip doesn't cut it. Grows out of the icon (left origin) and
          // glides between items instead of re-appearing, so moving down the rail feels continuous.
          <motion.div
            role="tooltip"
            className="glass pointer-events-none fixed z-50 rounded-sm border border-black/5 bg-surface/85 px-2.5 py-1.5 text-label-lg whitespace-nowrap text-on-surface shadow-tile backdrop-blur-md backdrop-saturate-150"
            style={{ left: hint.x, originX: 0, translateY: '-50%' }}
            initial={{ opacity: 0, scale: 0.92, x: -4, top: hint.y }}
            animate={{ opacity: 1, scale: 1, x: 0, top: hint.y }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.1 } }}
            transition={spring}
          >
            {hint.label}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
}
