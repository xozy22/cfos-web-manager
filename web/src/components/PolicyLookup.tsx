// Policy Lookup: simuliert das Regel-Matching wie FortiGate.
// Eingabe von Quell-/Ziel-Interface, -Adresse und Dienst -> greifende Regel.

import { useMemo, useState } from 'react';
import { Crosshair, ArrowRight, ShieldCheck, ShieldX, Search } from 'lucide-react';
import { useCmdbList } from '../api/hooks';
import { memberToArray } from '../schema/values';
import { Modal } from './common';
import { useT } from '../settings';

type Row = Record<string, unknown>;

// Rekursive Pruefung: ist `target` (ggf. ueber Gruppen) in der Mitgliederliste?
function memberOf(groupMap: Map<string, string[]>, names: string[], target: string, special: string, seen = new Set<string>()): boolean {
  for (const n of names) {
    if (n === special || n === target) return true;
    if (groupMap.has(n) && !seen.has(n)) {
      seen.add(n);
      if (memberOf(groupMap, groupMap.get(n)!, target, special, seen)) return true;
    }
  }
  return false;
}

function intfMatch(policyIntfs: string[], target: string): boolean {
  if (target === 'any') return true;
  return policyIntfs.some((i) => i === 'any' || i === target);
}

export function PolicyLookup({ onClose }: { onClose: () => void }) {
  const t = useT();
  const policies = useCmdbList<Row>('cmdb/firewall/policy');
  const addrgrps = useCmdbList<Row>('cmdb/firewall/addrgrp');
  const addresses = useCmdbList<Row>('cmdb/firewall/address');
  const services = useCmdbList<Row>('cmdb/firewall.service/custom');
  const svcgroups = useCmdbList<Row>('cmdb/firewall.service/group');
  const interfaces = useCmdbList<Row>('cmdb/system/interface');

  const [srcIntf, setSrcIntf] = useState('any');
  const [dstIntf, setDstIntf] = useState('any');
  const [srcAddr, setSrcAddr] = useState('all');
  const [dstAddr, setDstAddr] = useState('all');
  const [service, setService] = useState('ALL');
  const [result, setResult] = useState<{ match: Row | null; ran: boolean }>({ match: null, ran: false });

  // dedupliziert – die Spezialwerte all/any/ALL koennen auch als echte Objekte existieren
  const intfOpts = useMemo(
    () => [...new Set(['any', ...(interfaces.data?.results ?? []).map((r) => String(r.name))])],
    [interfaces.data],
  );
  const addrOpts = useMemo(() => {
    const a = (addresses.data?.results ?? []).map((r) => String(r.name));
    const g = (addrgrps.data?.results ?? []).map((r) => String(r.name));
    return [...new Set(['all', ...g, ...a])];
  }, [addresses.data, addrgrps.data]);
  const svcOpts = useMemo(() => {
    const s = (services.data?.results ?? []).map((r) => String(r.name));
    const g = (svcgroups.data?.results ?? []).map((r) => String(r.name));
    return [...new Set(['ALL', ...g, ...s])];
  }, [services.data, svcgroups.data]);

  const addrGroupMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const g of addrgrps.data?.results ?? []) m.set(String(g.name), memberToArray(g.member, 'name'));
    return m;
  }, [addrgrps.data]);
  const svcGroupMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const g of svcgroups.data?.results ?? []) m.set(String(g.name), memberToArray(g.member, 'name'));
    return m;
  }, [svcgroups.data]);

  const loading = policies.isLoading || addresses.isLoading || services.isLoading;

  function run() {
    const list = policies.data?.results ?? [];
    let match: Row | null = null;
    for (const p of list) {
      if (String(p.status) === 'disable') continue;
      const ok =
        intfMatch(memberToArray(p.srcintf, 'name'), srcIntf) &&
        intfMatch(memberToArray(p.dstintf, 'name'), dstIntf) &&
        memberOf(addrGroupMap, memberToArray(p.srcaddr, 'name'), srcAddr, 'all') &&
        memberOf(addrGroupMap, memberToArray(p.dstaddr, 'name'), dstAddr, 'all') &&
        memberOf(svcGroupMap, memberToArray(p.service, 'name'), service, 'ALL');
      if (ok) { match = p; break; }
    }
    setResult({ match, ran: true });
  }

  const sel = (val: string, set: (v: string) => void, opts: string[]) => (
    <select className="select mono" value={val} onChange={(e) => { set(e.target.value); setResult({ match: null, ran: false }); }}>
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );

  const action = result.match ? String(result.match.action ?? 'accept').toLowerCase() : null;

  return (
    <Modal wide title={<><Crosshair size={16} style={{ verticalAlign: -3, marginRight: 7, color: 'var(--accent)' }} />Policy Lookup</>} onClose={onClose}>
      <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 16 }}>
        {t('Simulate a connection attempt – the first matching, active rule applies (like FortiGate).', 'Simuliere einen Verbindungsversuch – die erste zutreffende, aktive Regel greift (wie FortiGate).')}
      </p>

      <div className="lookup-grid">
        <div>
          <div className="field-label">{t('Source', 'Quelle')}</div>
          <div className="lookup-pair">
            {sel(srcIntf, setSrcIntf, intfOpts)}
            {sel(srcAddr, setSrcAddr, addrOpts)}
          </div>
        </div>
        <ArrowRight size={18} className="dim" style={{ alignSelf: 'end', marginBottom: 8 }} />
        <div>
          <div className="field-label">{t('Destination', 'Ziel')}</div>
          <div className="lookup-pair">
            {sel(dstIntf, setDstIntf, intfOpts)}
            {sel(dstAddr, setDstAddr, addrOpts)}
          </div>
        </div>
        <div>
          <div className="field-label">{t('Service', 'Dienst')}</div>
          {sel(service, setService, svcOpts)}
        </div>
      </div>

      <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-primary" onClick={run} disabled={loading}>
          {loading ? <span className="spinner" /> : <Search size={15} />} {t('Find rule', 'Regel suchen')}
        </button>
      </div>

      {result.ran && (
        <div className="lookup-result" style={{ marginTop: 16 }}>
          {result.match ? (
            <div className={`result-card ${action === 'accept' ? 'ok' : 'deny'}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {action === 'accept' ? <ShieldCheck size={20} color="var(--green)" /> : <ShieldX size={20} color="var(--red)" />}
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {t('Rule', 'Regel')} #{String(result.match.policyid)} {t('applies', 'greift')}: {String(result.match.name) || t('(no name)', '(ohne Namen)')}
                  </div>
                  <div className="dim" style={{ fontSize: 'var(--fs-xs)' }}>
                    {t('Action', 'Aktion')}: <span className={`badge ${action === 'accept' ? 'badge-green' : 'badge-red'}`} style={{ height: 17 }}>{action}</span>
                    {String(result.match.nat) === 'enable' && <span className="badge badge-blue" style={{ height: 17, marginLeft: 6 }}>NAT</span>}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="result-card deny">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldX size={20} color="var(--red)" />
                <div>
                  <div style={{ fontWeight: 600 }}>{t('No rule matches', 'Keine Regel trifft zu')}</div>
                  <div className="dim" style={{ fontSize: 'var(--fs-xs)' }}>{t('The traffic is dropped by the implicit deny.', 'Der Verkehr wird durch das implizite Deny verworfen.')}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
