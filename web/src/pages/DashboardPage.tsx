// Dashboard: Systemueberblick, Kennzahlen und Schnellzugriff.

import { useNavigate } from 'react-router-dom';
import {
  Shield, Network, Boxes, Users, Cpu, HardDrive, Hash, GitBranch,
  Server, ArrowUpRight, Activity, Lock,
} from 'lucide-react';
import { useConnection, useSchema, useCmdbList } from '../api/hooks';
import { LoadingState, ErrorState } from '../components/common';
import { useT } from '../settings';

function StatCard({
  icon, label, value, foot, to,
}: { icon: React.ReactNode; label: string; value: React.ReactNode; foot?: string; to?: string }) {
  const navigate = useNavigate();
  return (
    <div className="stat-card" style={to ? { cursor: 'pointer' } : undefined} onClick={to ? () => navigate(to) : undefined}>
      <div className="sc-label">{icon} {label}</div>
      <div className="sc-value">{value}</div>
      {foot && <div className="sc-foot">{foot}</div>}
    </div>
  );
}

function useCount(path: string) {
  const q = useCmdbList(path);
  const n = Array.isArray(q.data?.results) ? q.data!.results!.length : undefined;
  return { n, loading: q.isLoading };
}

export function DashboardPage() {
  const t = useT();
  const { data: conn } = useConnection();
  const { data: registry, isLoading, error, refetch } = useSchema();
  const navigate = useNavigate();

  const policies = useCount('cmdb/firewall/policy');
  const addresses = useCount('cmdb/firewall/address');
  const services = useCount('cmdb/firewall.service/custom');
  const interfaces = useCount('cmdb/system/interface');
  const admins = useCount('cmdb/system/admin');
  const routes = useCount('cmdb/router/static');

  if (isLoading) return <LoadingState label={t('Loading schema…', 'Schema wird geladen…')} />;
  if (error || !registry) return <ErrorState error={error ?? t('Schema not available', 'Schema nicht verfuegbar')} onRetry={() => refetch()} />;

  const meta = registry.meta;
  const num = (x: { n?: number; loading: boolean }) => (x.loading ? '…' : x.n ?? '–');

  const quick = [
    { icon: <Shield size={18} />, title: t('Firewall policies', 'Firewall-Richtlinien'), sub: t('Rules & order', 'Regeln & Reihenfolge'), to: '/cmdb/firewall/policy' },
    { icon: <Boxes size={18} />, title: t('Addresses & groups', 'Adressen & Gruppen'), sub: t('Network objects', 'Netzwerkobjekte'), to: '/cmdb/firewall/address' },
    { icon: <Network size={18} />, title: t('Interfaces', 'Schnittstellen'), sub: t('Interfaces & IPs', 'Interfaces & IPs'), to: '/cmdb/system/interface' },
    { icon: <Lock size={18} />, title: t('IPsec VPN', 'IPsec VPN'), sub: t('Phase 1 / Phase 2', 'Phase 1 / Phase 2'), to: '/cmdb/vpn.ipsec/phase1-interface' },
    { icon: <Activity size={18} />, title: t('IPS sensors', 'IPS-Sensoren'), sub: t('Intrusion Prevention', 'Intrusion Prevention'), to: '/cmdb/ips/sensor' },
    { icon: <Server size={18} />, title: t('Global settings', 'Globale Einstellungen'), sub: t('System configuration', 'System-Konfiguration'), to: '/cmdb/system/global' },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('Overview', 'Uebersicht')}</h1>
          <div className="page-sub">
            {t('Connected to', 'Verbunden mit')} <span className="mono" style={{ color: 'var(--accent)' }}>{conn?.host}</span>
            {meta.source === 'local' && <> · {t('Schema from local file', 'Schema aus lokaler Datei')}</>}
          </div>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 22 }}>
        <StatCard icon={<Shield size={13} />} label={t('Policies', 'Richtlinien')} value={num(policies)} foot="firewall.policy" to="/cmdb/firewall/policy" />
        <StatCard icon={<Boxes size={13} />} label={t('Address objects', 'Adressobjekte')} value={num(addresses)} foot="firewall.address" to="/cmdb/firewall/address" />
        <StatCard icon={<Hash size={13} />} label={t('Services', 'Dienste')} value={num(services)} foot="firewall.service.custom" to="/cmdb/firewall.service/custom" />
        <StatCard icon={<Network size={13} />} label={t('Interfaces', 'Schnittstellen')} value={num(interfaces)} foot="system.interface" to="/cmdb/system/interface" />
        <StatCard icon={<GitBranch size={13} />} label={t('Static routes', 'Statische Routen')} value={num(routes)} foot="router.static" to="/cmdb/router/static" />
        <StatCard icon={<Users size={13} />} label={t('Administrators', 'Administratoren')} value={num(admins)} foot="system.admin" to="/cmdb/system/admin" />
      </div>

      <div className="row-gap" style={{ alignItems: 'stretch', gap: 16, marginBottom: 22 }}>
        <div className="card card-pad" style={{ flex: '1 1 320px' }}>
          <div className="panel-title" style={{ marginBottom: 14 }}>{t('System', 'System')}</div>
          <div className="info-rows">
            <div className="info-row"><span className="k"><Cpu size={13} style={{ verticalAlign: -2, marginRight: 6 }} />{t('FortiOS version', 'FortiOS-Version')}</span><span className="v">{meta.version ?? '–'}</span></div>
            <div className="info-row"><span className="k"><HardDrive size={13} style={{ verticalAlign: -2, marginRight: 6 }} />{t('Build', 'Build')}</span><span className="v">{meta.build ?? '–'}</span></div>
            <div className="info-row"><span className="k"><Hash size={13} style={{ verticalAlign: -2, marginRight: 6 }} />{t('Serial number', 'Seriennummer')}</span><span className="v">{meta.serial || '–'}</span></div>
            <div className="info-row"><span className="k">{t('Object types in schema', 'Objekttypen im Schema')}</span><span className="v">{registry.entries.length}</span></div>
            <div className="info-row"><span className="k">{t('Schema source', 'Schema-Quelle')}</span><span className="v">{meta.source === 'live' ? t('live', 'live') : t('local', 'lokal')}</span></div>
          </div>
        </div>

        <div style={{ flex: '2 1 480px' }}>
          <div className="panel-title" style={{ marginBottom: 14 }}>{t('Quick access', 'Schnellzugriff')}</div>
          <div className="section-grid">
            {quick.map((q) => (
              <div className="quick-card" key={q.to} onClick={() => navigate(q.to)}>
                <div className="qc-icon">{q.icon}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="qc-title">{q.title}</div>
                  <div className="qc-sub">{q.sub}</div>
                </div>
                <ArrowUpRight size={16} className="dim" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
