// IPsec-VPN-Assistent: legt Phase 1 + Phase 2 in einem gefuehrten Flow an (wie FortiGate).

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, Server, KeyRound, Network, ArrowRight, ArrowLeft, Check, ShieldAlert } from 'lucide-react';
import { useCmdbList } from '../api/hooks';
import { cmdb, ApiError } from '../api/client';
import { Modal } from './common';
import { useToast } from './Toast';
import { useT } from '../settings';

const PROPOSAL = 'aes256-sha256 aes128-sha256';

export function VpnWizard({ onClose }: { onClose: () => void }) {
  const t = useT();
  const STEPS = [t('Tunnel', 'Tunnel'), t('Authentication', 'Authentifizierung'), t('Selectors', 'Selektoren')];
  const interfaces = useCmdbList<Record<string, unknown>>('cmdb/system/interface');
  const qc = useQueryClient();
  const toast = useToast();

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [v, setV] = useState({
    name: '',
    remoteGw: '',
    iface: '',
    ikeVersion: '2',
    psk: '',
    localSubnet: '0.0.0.0 0.0.0.0',
    remoteSubnet: '0.0.0.0 0.0.0.0',
  });
  const set = (k: keyof typeof v, val: string) => setV((p) => ({ ...p, [k]: val }));

  const ifaceOpts = (interfaces.data?.results ?? []).map((r) => String(r.name));

  const canNext = step === 0 ? v.name.trim() && v.remoteGw.trim() : step === 1 ? v.psk.length > 0 : true;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      await cmdb.create('cmdb/vpn.ipsec/phase1-interface', {
        name: v.name.trim(),
        type: 'static',
        interface: v.iface,
        'ike-version': v.ikeVersion,
        'remote-gw': v.remoteGw.trim(),
        authmethod: 'psk',
        psksecret: v.psk,
        proposal: PROPOSAL,
      });
      await cmdb.create('cmdb/vpn.ipsec/phase2-interface', {
        name: `${v.name.trim()}_p2`,
        phase1name: v.name.trim(),
        proposal: PROPOSAL,
        'src-subnet': v.localSubnet.trim(),
        'dst-subnet': v.remoteSubnet.trim(),
      });
      qc.invalidateQueries({ queryKey: ['cmdb', 'cmdb/vpn.ipsec/phase1-interface'] });
      qc.invalidateQueries({ queryKey: ['cmdb', 'cmdb/vpn.ipsec/phase2-interface'] });
      toast.success(t('VPN tunnel created', 'VPN-Tunnel angelegt'), `${v.name} (Phase 1 + Phase 2)`);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal wide title={<><Lock size={16} style={{ verticalAlign: -3, marginRight: 7, color: 'var(--accent)' }} />{t('IPsec VPN wizard', 'IPsec-VPN-Assistent')}</>} onClose={onClose}>
      {/* Schritt-Anzeige */}
      <div className="wizard-steps">
        {STEPS.map((s, i) => (
          <div key={s} className={`wizard-step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}>
            <span className="ws-dot">{i < step ? <Check size={12} /> : i + 1}</span>
            <span>{s}</span>
          </div>
        ))}
      </div>

      <div className="stack" style={{ gap: 14, marginTop: 18, minHeight: 220 }}>
        {step === 0 && (
          <>
            <div>
              <label className="field-label"><Lock size={13} /> {t('Tunnel name', 'Tunnel-Name')}</label>
              <input className="input mono" placeholder={t('e.g. VPN_Site_B', 'z. B. VPN_Standort_B')} value={v.name} autoFocus onChange={(e) => set('name', e.target.value)} />
            </div>
            <div>
              <label className="field-label"><Server size={13} /> {t('Remote gateway (peer)', 'Remote Gateway (Gegenstelle)')}</label>
              <input className="input mono" placeholder="203.0.113.50" value={v.remoteGw} onChange={(e) => set('remoteGw', e.target.value)} />
            </div>
            <div className="row-gap" style={{ gap: 14 }}>
              <div style={{ flex: 1 }}>
                <label className="field-label"><Network size={13} /> {t('Local interface', 'Lokales Interface')}</label>
                <select className="select mono" value={v.iface} onChange={(e) => set('iface', e.target.value)}>
                  <option value="">{t('— select —', '— waehlen —')}</option>
                  {ifaceOpts.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label className="field-label">{t('IKE version', 'IKE-Version')}</label>
                <select className="select mono" value={v.ikeVersion} onChange={(e) => set('ikeVersion', e.target.value)}>
                  <option value="2">IKEv2</option>
                  <option value="1">IKEv1</option>
                </select>
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <label className="field-label"><KeyRound size={13} /> {t('Pre-shared key (PSK)', 'Pre-shared Key (PSK)')}</label>
              <input className="input mono" type="password" placeholder={t('Shared secret', 'Gemeinsames Geheimnis')} value={v.psk} autoFocus onChange={(e) => set('psk', e.target.value)} />
              <div className="field-hint">{t('Must be identical on both tunnel ends.', 'Muss auf beiden Tunnel-Enden identisch sein.')}</div>
            </div>
            <div className="ref-box" style={{ marginTop: 4 }}>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                {t('Encryption (proposal):', 'Verschluesselung (Proposal):')} <span className="mono">{PROPOSAL}</span> {t('– secure default, adjustable in the editor.', '– sichere Voreinstellung, im Editor anpassbar.')}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <label className="field-label"><Network size={13} /> {t('Local network (behind this firewall)', 'Lokales Netzwerk (hinter dieser Firewall)')}</label>
              <input className="input mono" placeholder="192.168.1.0 255.255.255.0" value={v.localSubnet} onChange={(e) => set('localSubnet', e.target.value)} />
            </div>
            <div>
              <label className="field-label"><Server size={13} /> {t('Remote network (behind the peer)', 'Remote-Netzwerk (hinter der Gegenstelle)')}</label>
              <input className="input mono" placeholder="192.168.20.0 255.255.255.0" value={v.remoteSubnet} onChange={(e) => set('remoteSubnet', e.target.value)} />
            </div>
            <div className="ref-box ok" style={{ marginTop: 4 }}>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                {t('This creates', 'Es werden')} <b style={{ color: 'var(--text)' }}>{t('Phase 1', 'Phase 1')}</b> (<span className="mono">{v.name || '…'}</span>) {t('and', 'und')}{' '}
                <b style={{ color: 'var(--text)' }}>{t('Phase 2', 'Phase 2')}</b> (<span className="mono">{v.name ? v.name + '_p2' : '…'}</span>){t('.', ' angelegt.')}
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="toast toast-error" style={{ boxShadow: 'none', animation: 'none' }}>
            <ShieldAlert size={16} color="var(--red)" style={{ marginTop: 1 }} />
            <div><div className="toast-title" style={{ fontSize: 'var(--fs-sm)' }}>{t('Creation failed', 'Anlegen fehlgeschlagen')}</div><div className="toast-msg">{error}</div></div>
          </div>
        )}
      </div>

      <div className="row-gap" style={{ justifyContent: 'space-between', marginTop: 18, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
        <button className="btn" onClick={() => (step === 0 ? onClose() : setStep((s) => s - 1))} disabled={busy}>
          {step === 0 ? t('Cancel', 'Abbrechen') : <><ArrowLeft size={15} /> {t('Back', 'Zurueck')}</>}
        </button>
        {step < 2 ? (
          <button className="btn btn-primary" onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
            {t('Next', 'Weiter')} <ArrowRight size={15} />
          </button>
        ) : (
          <button className="btn btn-primary" onClick={create} disabled={busy}>
            {busy ? <span className="spinner" /> : <Check size={15} />} {t('Create tunnel', 'Tunnel anlegen')}
          </button>
        )}
      </div>
    </Modal>
  );
}
