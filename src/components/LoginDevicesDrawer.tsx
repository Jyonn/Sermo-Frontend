import { ContentLoader } from './BoundaryState';
import {useEffect, useState} from 'react';
import {api, type LoginDevice} from '../lib/api';
import {useI18n} from '../lib/language';
import {showToast} from '../lib/toast';
import {ConfirmDialog} from './ConfirmDialog';
import {OverlayIconButton} from './OverlayIconButton';
import {SettingGroup, SettingRow} from './SettingRow';
import {SideDrawer} from './SideDrawer';
import './LoginDevicesDrawer.css';

function deviceIcon(client: string) {
  if (client.includes('iPad')) return 'tablet_mac';
  if (/Android|iPhone/.test(client)) return 'smartphone';
  return /Windows|macOS|Linux/.test(client) ? 'computer' : 'devices';
}

export function LoginDevicesDrawer({scope,open,onOpen,onClose}: {
  scope: string; open: boolean; onOpen: () => void; onClose: () => void;
}) {
  const {t,locale} = useI18n();
  const [devices,setDevices] = useState<LoginDevice[]>([]);
  const [revision,refresh] = useState(0);
  const [loading,setLoading] = useState(true);
  const [failed,setFailed] = useState(false);
  const [target,choose] = useState<LoginDevice | null>(null);
  const [removing,setRemoving] = useState(false);
  const [removeFailed,setRemoveFailed] = useState(false);
  useEffect(() => {
    if (!open) {
      choose(null);
      setDevices([]);
      setLoading(true);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    api.loginDevices(scope,controller.signal).then(rows => {
      if (!controller.signal.aborted) setDevices(rows);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  },[scope,open,revision]);

  async function remove() {
    if (!target || target.current || removing) return;
    setRemoving(true);
    setRemoveFailed(false);
    try {
      await api.removeLoginDevice(target.id,scope);
      setDevices(rows => rows.filter(row => row.id !== target.id));
      choose(null);
      showToast(t('devices.done'));
    } catch {
      setRemoveFailed(true);
    } finally {
      setRemoving(false);
    }
  }

  const date = new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'});
  const name = (row: LoginDevice) => row.client || t('devices.unknown');
  const details = (row: LoginDevice) => <>
    {row.site && <span>{row.site}</span>}
    {row.login_at != null && <span>{t('devices.since',{time:date.format(row.login_at*1000)})}</span>}
    <span>{t('devices.verified',{time:date.format(row.verified_at*1000)})}</span>
  </>;
  const group = (current: boolean) => {
    const rows = devices.filter(row => row.current === current);
    if (!rows.length) return null;
    return <section>
      <h3>{t(current ? 'devices.current' : 'devices.others')}</h3>
      <SettingGroup>{rows.map(row => <SettingRow key={row.id}
        icon={<span className="material-symbols-outlined" aria-hidden="true">{deviceIcon(row.client)}</span>}
        title={name(row)} description={details(row)}
        trailing={current ? null : <button className="device-remove" type="button"
          aria-label={t('devices.confirm',{name:name(row)})} disabled={loading || removing}
          onClick={() => { setRemoveFailed(false); choose(row); }}>{t('common.remove')}</button>}/>)}</SettingGroup>
    </section>;
  };
  return <SideDrawer open={open} historyKey="login-devices" onRouteOpen={onOpen} onClose={onClose}
    showTitle title={t('devices.title')}
    headerAction={<OverlayIconButton icon="refresh" aria-label={t('devices.reload')} disabled={loading || removing}
      onClick={() => refresh(n => n+1)}/>}>
    <div className="detail-list login-devices" aria-busy={loading}>
      {group(true)}
      {group(false)}
      {loading ? <ContentLoader label={t('common.loading')} rows={2} /> : failed || !devices.length ?
        <div role="alert"><p>{t('devices.failed')}</p>
          <button className="ghost-button" type="button" onClick={() => refresh(n => n+1)}>{t('common.retry')}</button>
        </div> : <>
          {devices.every(row => row.current) && <p role="status">{t('devices.only')}</p>}
          <p>{t('devices.note')}</p>
        </>}
    </div>
    {target && <ConfirmDialog className="login-device-confirm" open={open} title={t('devices.confirm',{name:name(target)})}
      description={t('devices.warning')} danger busy={removing} confirmLabel={t('common.remove')}
      onConfirm={remove} onClose={() => choose(null)}>
      <div className="device-confirm">{details(target)}</div>
      {removeFailed && <p role="alert">{t('devices.removeFailed')}</p>}
    </ConfirmDialog>}
  </SideDrawer>;
}
