import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ChannelList from './ChannelList';
import ChatInfo from './ChatInfo';
import Discover from './Discover';
import { ExtrasProvider } from './extras';
import { StatusComposer, StatusViewer } from './status';
import { api } from './backend';
import ChatView from './ChatView';
import { EventDialog, NewChannelDialog, PollDialog, ReportDialog } from './Dialogs';
import { AdminPanel, ChannelInfo, MemberCard, MembersPanel, ProfileEditor, SearchPanel } from './Panels';
import { ForumProvider, useForum } from './store';
import type { FMessage } from './types';
import './forum.css';
import './forum-wa.css';

type Modal = null | 'profile' | 'members' | 'info' | 'search' | 'poll' | 'event' | 'new' | 'admin' | 'discover' | 'newstatus';

function Inner() {
  const f = useForum();
  const [modal, setModal] = useState<Modal>(null);
  const [member, setMember] = useState<string>('');
  const [report, setReport] = useState<FMessage | null>(null);
  const [viewing, setViewing] = useState<string>('');
  const [sp, setSp] = useSearchParams();
  const close = () => setModal(null);
  const wantJoin = sp.get('join') ?? '';
  const ready = f.status === 'ready';
  // An invite link (…/forum?join=CODE) joins the group once the Forum is open.
  useEffect(() => {
    if (!ready || wantJoin === '') return;
    const n = new URLSearchParams(sp); n.delete('join'); setSp(n, { replace: true });
    void f.act(() => api.joinByCode(wantJoin), 'Joined the group').then(async (ch) => { if (ch) { await f.refreshChannels(); f.open(ch.id); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, wantJoin]);
  const grouped = f.active?.kind === 'group' || f.active?.kind === 'channel';
  if (f.status === 'loading') return <div className="fm-boot" role="status"><span className="fm-spin" /><b>Opening the forum…</b></div>;
  if (f.status === 'error') return (
    <div className="fm-boot" role="alert"><b>The forum could not open.</b><p>{f.error}</p>
      <small>If this is the first time, the forum SQL must be run in Supabase, and your account needs 2-step verification.</small>
      <button type="button" className="yk-btn" onClick={() => window.location.reload()}>Try again</button></div>
  );
  return (
    <div className={'fm-app' + (f.activeId !== '' ? ' has-chat' : '')}>
      <ChannelList onNew={() => setModal('new')} onProfile={() => setModal('profile')} onAdmin={() => setModal('admin')} onDiscover={() => setModal('discover')} onStatus={setViewing} onNewStatus={() => setModal('newstatus')} />
      <ChatView onBack={f.close} onMembers={() => setModal(grouped ? 'info' : 'members')} onInfo={() => setModal('info')} onSearch={() => setModal('search')}
        onProfile={(id) => setMember(id)} onPoll={() => setModal('poll')} onEvent={() => setModal('event')} onReport={setReport} />
      {modal === 'profile' && <ProfileEditor onClose={close} />}
      {modal === 'members' && <MembersPanel onClose={close} onOpen={(id) => { close(); setMember(id); }} />}
      {modal === 'info' && (grouped ? <ChatInfo onClose={close} onOpenMember={(id) => { close(); setMember(id); }} /> : <ChannelInfo onClose={close} />)}
      {modal === 'discover' && <Discover onClose={close} />}
      {modal === 'newstatus' && <StatusComposer onClose={close} />}
      {viewing !== '' && <StatusViewer startUserId={viewing} onClose={() => setViewing('')} />}
      {modal === 'search' && <SearchPanel onClose={close} />}
      {modal === 'poll' && <PollDialog onClose={close} />}
      {modal === 'event' && <EventDialog onClose={close} />}
      {modal === 'new' && <NewChannelDialog onClose={close} />}
      {modal === 'admin' && <AdminPanel onClose={close} />}
      {member !== '' && <MemberCard id={member} onClose={() => setMember('')} />}
      {report && <ReportDialog m={report} onClose={() => setReport(null)} />}
    </div>
  );
}

export default function ForumPage() {
  const [sp, setSp] = useSearchParams();
  return (
    <ForumProvider initialSlug={sp.get('c') ?? ''} onSlug={(s) => { const n = new URLSearchParams(sp); if (s === '') n.delete('c'); else n.set('c', s); setSp(n, { replace: true }); }}>
      <ExtrasProvider><Inner /></ExtrasProvider>
    </ForumProvider>
  );
}
// yk-eof
