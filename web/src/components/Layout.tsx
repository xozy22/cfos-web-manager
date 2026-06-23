// App-Shell: Sidebar-Navigation (aus dem Schema) + Topbar.

import { useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, RefreshCw, ChevronRight, Terminal, Sun, Moon, Languages } from 'lucide-react';
import { useConnection, useSchema } from '../api/hooks';
import { buildNav } from '../schema/nav';
import { useSettings, type Lang } from '../settings';
import { SystemSwitcher } from './SystemSwitcher';

function BrandMark() {
  return (
    <div className="brand-mark">
      <Terminal size={16} color="#fff1ef" strokeWidth={2.6} />
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { data: conn } = useConnection();
  const { data: registry } = useSchema(!!conn?.connected);
  const location = useLocation();
  const { theme, toggleTheme, lang, setLang, t } = useSettings();

  const groups = useMemo(() => (registry ? buildNav(registry, lang) : []), [registry, lang]);

  const crumbs = useMemo(() => deriveCrumbs(location.pathname, registry, lang, t), [location.pathname, registry, lang, t]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <div style={{ lineHeight: 1.15 }}>
            <div className="brand-name">cFOS<span className="sub"> Web Manager</span></div>
            <div className="brand-tag">FortiOS · CMDB</div>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-group">
            <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} end>
              <span className="ni-icon"><LayoutDashboard size={16} /></span>
              {t('Dashboard', 'Dashboard')}
            </NavLink>
          </div>

          {groups.map((g) => {
            const Icon = g.icon;
            return (
              <div className="nav-group" key={g.id}>
                <div className="nav-group-label"><Icon size={13} /> {g.label}</div>
                {g.objects.map((o) => (
                  <NavLink
                    key={o.key}
                    to={o.to ?? `/cmdb/${o.path}/${o.name}`}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <span style={{ width: 16 }} />
                    <span className="truncate">{o.label}</span>
                    {!o.isTable && !o.to && <span className="ni-count">cfg</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="crumbs">
            {crumbs.map((c, i) => (
              <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {i > 0 && <ChevronRight size={13} className="sep" />}
                <span className={i === crumbs.length - 1 ? 'cur' : ''}>{c}</span>
              </span>
            ))}
          </div>
          <div className="topbar-spacer" />
          <button className="btn-ghost btn-sm" style={{ gap: 5 }}
            title={t('Switch language', 'Sprache wechseln')}
            onClick={() => setLang(lang === 'en' ? 'de' : 'en')}>
            <Languages size={15} /> {lang.toUpperCase()}
          </button>
          <button className="btn-ghost btn-icon"
            title={theme === 'dark' ? t('Light mode', 'Heller Modus') : t('Dark mode', 'Dunkler Modus')}
            onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button className="btn-ghost btn-icon" title={t('Refresh', 'Aktualisieren')} onClick={() => window.location.reload()}>
            <RefreshCw size={15} />
          </button>
          <SystemSwitcher />
        </header>

        <main className="content">
          <div className="content-narrow">{children}</div>
        </main>
      </div>
    </div>
  );
}

function deriveCrumbs(
  pathname: string,
  registry: ReturnType<typeof useSchema>['data'],
  lang: Lang,
  t: (en: string, de: string) => string,
): string[] {
  if (pathname === '/' || pathname === '') return [t('Dashboard', 'Dashboard')];
  // Sammelseiten: Gruppe + Section-Label aus der Navigation ableiten
  if (pathname.startsWith('/section/') && registry) {
    for (const g of buildNav(registry, lang)) {
      const obj = g.objects.find((o) => o.to === pathname);
      if (obj) return [g.label, obj.label];
    }
  }
  const m = pathname.match(/^\/cmdb\/([^/]+)\/([^/]+)/);
  if (m && registry) {
    const [, path, name] = m;
    const key = `${path}/${name}`.replace(/\./g, '/');
    const entry = registry.get(key);
    const groups = buildNav(registry, lang);
    for (const g of groups) {
      const obj = g.objects.find((o) => o.key === key);
      if (obj) return [g.label, obj.label];
    }
    if (entry) return [path, name];
  }
  return ['cFOS'];
}
