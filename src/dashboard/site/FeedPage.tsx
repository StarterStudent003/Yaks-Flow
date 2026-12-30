import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, BadgeCheck, Bookmark, Check, ChevronDown, Heart, LayoutList, Link2, MessageCircle, Pin, Repeat2, Rows3, Search, Send, Share2, User, X } from 'lucide-react';
import { useSiteConfig } from './data';
import { SocialRow } from './icons';
import SiteLayout from './SiteLayout';
import { addComment, ago, commenter, day, count, countShare, full, likedLocal, loadComments, loadOne, loadPage, loadSaved, myLikes, saved, setLike } from './feed';
import type { FeedComment, FeedPost } from './feed';
import { keep as keepStore } from './consent';
import { AdSlot } from '../ads/AdSlot';
import './feed.css';

const KINDS: [string, string][] = [['all', 'All'], ['update', 'Updates'], ['market', 'Market'], ['education', 'Learn'], ['notice', 'Notices'], ['saved', 'Saved']];
const CACHE = 'yk.feed.v1';

function readCache(): FeedPost[] { try { const a: unknown = JSON.parse(sessionStorage.getItem(CACHE) || '[]'); return Array.isArray(a) ? (a as FeedPost[]).slice(0, 8) : []; } catch { return []; } }

function Avatar({ src }: { src: string }) {
  if (!src) return <span className="fd-av is-user" aria-hidden="true"><User size={22} /></span>;
  return <span className="fd-av"><img src={src} alt="" width={44} height={44} decoding="async" /></span>;
}

function Thread({ post, onCount, brand }: { post: FeedPost; onCount: (n: number) => void; brand: string }) {
  const [list, setList] = useState<FeedComment[] | null>(null);
  const [name, setName] = useState(commenter.read());
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  useEffect(() => { let on = true; void loadComments(post.id).then((r) => { if (on) setList(r); }); return () => { on = false; }; }, [post.id]);
  const send = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    setMsg(null);
    if (name.trim().length < 2) { setMsg({ ok: false, t: 'Enter your name.' }); return; }
    if (text.trim().length < 1) { setMsg({ ok: false, t: 'Write a comment.' }); return; }
    setBusy(true);
    const r = await addComment(post.id, name.trim(), text.trim());
    setBusy(false);
    if ('error' in r) { setMsg({ ok: false, t: r.error || 'Not sent. Try again.' }); return; }
    commenter.write(name.trim());
    if (r.status === 'approved') {
      setList((l) => [{ id: 'new' + Date.now(), name: name.trim(), body: text.trim(), is_staff: false, created_at: new Date().toISOString() }, ...(l ?? [])]);
      onCount(post.comment_count + 1); setMsg({ ok: true, t: 'Posted.' });
    } else setMsg({ ok: true, t: 'Thank you. Your comment will show after an administrator approves it.' });
    setText('');
  };
  return (
    <div className="fd-thread">
      {post.comments_open ? (
        <form className="fd-cform" onSubmit={(e) => void send(e)} noValidate>
          <input className="fd-in" placeholder="Your name" aria-label="Your name" maxLength={40} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="fd-crow">
            <textarea className="fd-in" placeholder="Add a comment" aria-label="Comment" rows={1} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="fd-send" disabled={busy} aria-label="Send comment"><Send size={18} aria-hidden="true" /></button>
          </div>
          {msg && <p className={'fd-msg' + (msg.ok ? ' is-ok' : ' is-err')} role={msg.ok ? 'status' : 'alert'}>{msg.t}</p>}
        </form>
      ) : <p className="fd-fine">Comments are closed on this post.</p>}
      {list === null && <div className="fd-sk fd-sk-line" />}
      {list !== null && list.length === 0 && <p className="fd-fine">No comments yet. Be the first.</p>}
      {list?.map((c) => (
        <div key={c.id} className={'fd-c' + (c.is_staff ? ' is-staff' : '')}>
          <b>{c.is_staff ? brand : c.name}{c.is_staff && <BadgeCheck size={14} aria-label="Official" />}</b>
          <time title={full(c.created_at)} dateTime={c.created_at}>{ago(c.created_at)}</time>
          <p>{c.body}</p>
        </div>
      ))}
    </div>
  );
}

function Card({ p, brand, logo, liked, isSaved, onLike, onSave, onPatch, toast }: {
  p: FeedPost; brand: string; logo: string; liked: boolean; isSaved: boolean;
  onLike: (p: FeedPost) => void; onSave: (id: string) => void; onPatch: (id: string, c: Partial<FeedPost>) => void; toast: (t: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [bad, setBad] = useState(false);
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!zoom) return;
    const k = (e: KeyboardEvent): void => { if (e.key === 'Escape') setZoom(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [zoom]);
  const long = p.body.length > 280 || p.body.split('\n').length > 5;
  const link = location.origin + '/updates#' + p.id;
  const sent = async (): Promise<void> => { const n = await countShare(p.id); if (n !== null) onPatch(p.id, { share_count: n }); };
  const copyLink = async (): Promise<void> => { setMenu(false); try { await navigator.clipboard.writeText(link); toast('Link copied'); void sent(); } catch { toast('Could not copy'); } };
  const out = (u: string): void => { setMenu(false); window.open(u, '_blank', 'noopener,noreferrer'); void sent(); };
  const share = async (): Promise<void> => {
    setMenu(false);
    const url = link;
    try {
      if (navigator.share) await navigator.share({ title: p.title, text: p.title, url });
      else { await navigator.clipboard.writeText(url); toast('Link copied'); }
    } catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return; try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { toast('Could not share'); return; } }
    const n = await countShare(p.id);
    if (n !== null) onPatch(p.id, { share_count: n });
  };
  return (
    <article id={p.id} className={'fd-card' + (p.pinned ? ' is-pin' : '')}>
      {p.repost_from && <p className="fd-rp"><Repeat2 size={15} aria-hidden="true" /> {brand} reposted from <b>{p.source_url ? <a href={p.source_url} target="_blank" rel="noopener noreferrer nofollow">{p.repost_from}</a> : p.repost_from}</b></p>}
      {p.pinned && <p className="fd-rp"><Pin size={14} aria-hidden="true" /> Pinned</p>}
      <header className="fd-h">
        <Avatar src={p.author_role === 'client' ? '' : logo} />
        <div className="fd-who">
          <b>{p.author || brand}{p.author_role === 'client' ? <span className="fd-cl">Client</span> : <BadgeCheck size={16} className="fd-ok" aria-label="Official account" />}</b>
          <span><time title={full(p.created_at)} dateTime={p.created_at}>{ago(p.created_at)}</time> · {day(p.created_at)}</span>
        </div>
        <span className={'fd-kind k-' + p.kind}>{p.kind}</span>
      </header>
      <h3 className="fd-t">{p.title}</h3>
      {p.body && <p className={'fd-b' + (long && !more ? ' is-clamp' : '')}>{p.body}</p>}
      {long && <button type="button" className="fd-more" onClick={() => setMore(!more)}>{more ? 'Show less' : 'Show more'}</button>}
      {p.image && !bad && <button type="button" className="fd-img fd-zoom" aria-label="View the picture larger" onClick={() => setZoom(true)}><img src={p.image} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /></button>}
      {zoom && p.image && <div className="fd-lb" role="dialog" aria-modal="true" aria-label="Picture" onClick={() => setZoom(false)}><button type="button" className="fd-lb-x" aria-label="Close picture" onClick={() => setZoom(false)}><X size={22} /></button><img src={p.image} alt="" onClick={(e) => e.stopPropagation()} /></div>}
      <footer className="fd-act">
        <button type="button" className={'fd-btn' + (liked ? ' is-on is-like' : '')} aria-pressed={liked} aria-label={liked ? 'Unlike' : 'Like'} onClick={() => onLike(p)}><Heart size={20} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" /><span>{count(p.like_count)}</span></button>
        <button type="button" className={'fd-btn' + (open ? ' is-on' : '')} aria-expanded={open} aria-label="Comments" onClick={() => setOpen(!open)}><MessageCircle size={20} aria-hidden="true" /><span>{count(p.comment_count)}</span></button>
        <button type="button" className="fd-btn" aria-label="Repost or share" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><Repeat2 size={21} aria-hidden="true" /><span>{count(p.share_count)}</span></button>
        <button type="button" className={'fd-btn fd-end' + (isSaved ? ' is-on' : '')} aria-pressed={isSaved} aria-label={isSaved ? 'Remove from saved' : 'Save'} onClick={() => onSave(p.id)}><Bookmark size={20} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" /></button>
      </footer>
      {menu && (
        <div className="fd-menu" role="menu" aria-label="Share this post">
          <button type="button" role="menuitem" onClick={() => void share()}><Share2 size={16} aria-hidden="true" /> Share</button>
          <button type="button" role="menuitem" onClick={() => out('https://wa.me/?text=' + encodeURIComponent(p.title + ' ' + link))}>WhatsApp</button>
          <button type="button" role="menuitem" onClick={() => out('https://twitter.com/intent/tweet?text=' + encodeURIComponent(p.title) + '&url=' + encodeURIComponent(link))}>X</button>
          <button type="button" role="menuitem" onClick={() => out('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link))}>Facebook</button>
          <button type="button" role="menuitem" onClick={() => void copyLink()}><Link2 size={16} aria-hidden="true" /> Copy link</button>
        </div>
      )}
      {open && <Thread post={p} brand={brand} onCount={(n) => onPatch(p.id, { comment_count: n })} />}
    </article>
  );
}

export default function FeedPage() {
  const cfg = useSiteConfig();
  const [kind, setKind] = useState('all');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [posts, setPosts] = useState<FeedPost[]>(() => readCache());
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(() => (readCache().length ? 'ok' : 'loading'));
  const [more, setMore] = useState(false);
  const [busyMore, setBusyMore] = useState(false);
  const [liked, setLiked] = useState<Set<string>>(() => likedLocal.read());
  const [keep, setKeep] = useState<Set<string>>(() => saved.read());
  const [note, setNote] = useState('');
  const [tick, setTick] = useState(0);
  const [sort, setSort] = useState<'new' | 'liked' | 'talked'>('new');
  const [compact, setCompact] = useState<boolean>(() => { try { return localStorage.getItem('yk.site.fdview') === 'compact'; } catch { return false; } });
  const [fresh, setFresh] = useState(0);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const run = useRef(0);
  const logo = '/yaks-web.webp';

  useEffect(() => { document.title = 'Updates · ' + cfg.brand; }, [cfg.brand]);
  useEffect(() => { document.documentElement.classList.add('fd-page'); return () => document.documentElement.classList.remove('fd-page'); }, []);
  useEffect(() => { const t = window.setTimeout(() => setDq(q), 350); return () => window.clearTimeout(t); }, [q]);
  const toast = useCallback((t: string) => { setNote(t); window.setTimeout(() => setNote(''), 2200); }, []);

  // first page: whenever the filter or the search changes
  useEffect(() => {
    const id = ++run.current;
    void (async () => {
      if (kind === 'saved') {
        const ids = [...saved.read()];
        const rows = await loadSaved(ids);
        if (id !== run.current) return;
        setPosts(rows); setMore(false); setState('ok'); return;
      }
      setState((s) => (kind === 'all' && !dq && posts.length > 0 && s === 'ok' ? s : 'loading'));
      const r = await loadPage(null, kind, dq);
      if (id !== run.current) return;
      if (!r) { setState('error'); return; }
      let rows = r.posts;
      const want = location.hash.slice(1);
      if (want && kind === 'all' && !dq && !rows.some((x) => x.id === want)) { const one = await loadOne(want); if (id !== run.current) return; if (one) rows = [one, ...rows]; }
      setPosts(rows); setMore(r.more); setState('ok');
      if (kind === 'all' && !dq) { try { sessionStorage.setItem(CACHE, JSON.stringify(rows.slice(0, 8))); } catch { /* ignore */ } }
      const mine = await myLikes(rows.map((x) => x.id));
      if (id === run.current) setLiked((old) => new Set([...old, ...mine]));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, dq, tick]);

  // scroll to a post that was linked to
  useEffect(() => {
    const want = location.hash.slice(1);
    if (!want || state !== 'ok') return;
    const el = document.getElementById(want);
    if (el) window.requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }, [state]);

  const next = useCallback(async () => {
    if (busyMore || !more || kind === 'saved') return;
    const last = [...posts].reverse().find((x) => !x.pinned);
    if (!last) return;
    const id = run.current;
    setBusyMore(true);
    const r = await loadPage(last.created_at, kind, dq);
    setBusyMore(false);
    if (id !== run.current) return;
    if (!r) { toast('Could not load more. Try again.'); return; }
    setPosts((old) => { const seen = new Set(old.map((x) => x.id)); return [...old, ...r.posts.filter((x) => !seen.has(x.id))]; });
    setMore(r.more);
    const mine = await myLikes(r.posts.map((x) => x.id));
    setLiked((old) => new Set([...old, ...mine]));
  }, [busyMore, more, kind, posts, dq, toast]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) void next(); }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [more, next]);

  const patch = useCallback((id: string, c: Partial<FeedPost>) => setPosts((l) => l.map((x) => (x.id === id ? { ...x, ...c } : x))), []);
  const like = useCallback((p: FeedPost) => {
    const on = !liked.has(p.id);
    setLiked((s) => { const n = new Set(s); if (on) n.add(p.id); else n.delete(p.id); likedLocal.write(n); return n; });
    patch(p.id, { like_count: Math.max(0, p.like_count + (on ? 1 : -1)) });
    void setLike(p.id, on).then((n) => {
      if (n === null) { // not saved: put it back
        setLiked((s) => { const m = new Set(s); if (on) m.delete(p.id); else m.add(p.id); likedLocal.write(m); return m; });
        patch(p.id, { like_count: p.like_count }); toast('Could not save your like');
      } else patch(p.id, { like_count: n });
    });
  }, [liked, patch, toast]);
  const save = useCallback((id: string) => {
    setKeep((s) => { const n = new Set(s); if (n.has(id)) { n.delete(id); toast('Removed from saved'); } else { n.add(id); toast('Saved'); } saved.write(n); return n; });
    if (kind === 'saved') setPosts((l) => l.filter((x) => x.id !== id));
  }, [kind, toast]);

  const shown = useMemo(() => {
    if (sort === 'new') return posts;
    const key = (x: FeedPost): number => (sort === 'liked' ? x.like_count : x.comment_count);
    return [...posts].sort((a, b) => Number(b.pinned) - Number(a.pinned) || key(b) - key(a));
  }, [posts, sort]);
  const flip = (): void => { const n = !compact; setCompact(n); keepStore('yk.site.fdview', n ? 'compact' : 'comfortable'); };

  // every minute, quietly look for posts newer than the newest one on screen
  useEffect(() => {
    if (kind !== 'all' || dq || state !== 'ok') return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      void loadPage(null, 'all', '').then((r) => {
        if (!r) return;
        const have = new Set(posts.map((x) => x.id));
        setFresh(r.posts.filter((x) => !have.has(x.id) && !x.pinned).length);
      });
    }, 60000);
    return () => window.clearInterval(t);
  }, [kind, dq, state, posts]);
  const showFresh = (): void => { setFresh(0); setTick((v) => v + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const top = useMemo(() => [...posts].sort((a, b) => b.like_count - a.like_count).filter((x) => x.like_count > 0).slice(0, 3), [posts]);

  return (
    <SiteLayout cfg={cfg}>
      <section className="st-sec st-pg st-dark fd">
        <div className="st-wrap fd-grid">
          <div className={'fd-main' + (compact ? ' is-compact' : '')}>
            <div className="st-sh"><p className="st-eyebrow">Updates</p><h1 className="st-h2">Latest from {cfg.brand}.</h1></div>
            <div className="fd-bar">
              <label className="fd-search"><Search size={18} aria-hidden="true" /><input type="search" placeholder="Search posts" aria-label="Search posts" maxLength={40} value={q} onChange={(e) => setQ(e.target.value)} />{q && <button type="button" aria-label="Clear search" onClick={() => setQ('')}><X size={16} /></button>}</label>
              <div className="fd-chips" role="tablist" aria-label="Filter posts">{KINDS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>{l}{k === 'saved' && keep.size > 0 ? ' ' + keep.size : ''}</button>)}</div>
            </div>
            <div className="fd-tools" role="group" aria-label="Order and view">
              <span>Order</span>
              {([['new', 'Newest'], ['liked', 'Most liked'], ['talked', 'Most discussed']] as const).map(([k, l]) => <button key={k} type="button" className={sort === k ? 'is-on' : ''} aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>)}
              <button type="button" className="fd-view" aria-pressed={compact} onClick={flip}>{compact ? <Rows3 size={16} aria-hidden="true" /> : <LayoutList size={16} aria-hidden="true" />} {compact ? 'Compact' : 'Comfortable'}</button>
            </div>
            {fresh > 0 && <button type="button" className="fd-fresh" onClick={showFresh}><ArrowUp size={16} aria-hidden="true" /> {fresh} new {fresh === 1 ? 'post' : 'posts'}</button>}
            {state === 'loading' && [0, 1, 2].map((i) => <div key={i} className="fd-card fd-sk-card" aria-hidden="true"><div className="fd-sk fd-sk-head" /><div className="fd-sk fd-sk-line" /><div className="fd-sk fd-sk-line w70" /><div className="fd-sk fd-sk-img" /></div>)}
            {state === 'error' && <div className="fd-empty"><p>The updates could not be loaded.</p><button type="button" className="st-btn is-solid" onClick={() => setTick((t) => t + 1)}>Try again</button></div>}
            {state === 'ok' && posts.length === 0 && <div className="fd-empty"><p>{kind === 'saved' ? 'You have not saved any post yet. Tap the bookmark on a post to keep it here.' : dq ? 'No post matches your search.' : 'No posts yet. Please check back soon.'}</p></div>}
            {state === 'ok' && shown.map((p, i) => <Fragment key={p.id}><Card p={p} brand={cfg.brand} logo={logo} liked={liked.has(p.id)} isSaved={keep.has(p.id)} onLike={like} onSave={save} onPatch={patch} toast={toast} />{(i + 1) % 4 === 0 && <AdSlot place="website" formats={['card']} className="fd-ad" />}</Fragment>)}
            {state === 'ok' && more && <div ref={sentinel} className="fd-more-row"><button type="button" className="st-btn" disabled={busyMore} onClick={() => void next()}><ChevronDown size={18} aria-hidden="true" /> {busyMore ? 'Loading...' : 'Load more'}</button></div>}
            {state === 'ok' && !more && posts.length > 3 && kind !== 'saved' && <p className="fd-end-note"><Check size={16} aria-hidden="true" /> You have seen everything.</p>}
          </div>
          <aside className="fd-side" aria-label="About">
            <div className="fd-prof">
              <Avatar src={logo} />
              <b>{cfg.brand}<BadgeCheck size={16} className="fd-ok" aria-label="Official account" /></b>
              <p>{cfg.tagline}</p>
              <SocialRow links={cfg.socials} size={18} all />
              <Link to="/client" className="st-btn fd-join"><Share2 size={16} aria-hidden="true" /> Join us</Link>
            </div>
            {top.length > 0 && <div className="fd-prof fd-top"><b>Most liked</b>{top.map((t) => <a key={t.id} href={'#' + t.id} onClick={() => document.getElementById(t.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Heart size={14} aria-hidden="true" /> {count(t.like_count)} · {t.title}</a>)}</div>}
          </aside>
        </div>
      </section>
      <p className="fd-copy">© {new Date().getFullYear()} {cfg.brand}. All rights reserved. · Powered by <a href="https://yalerima.com.ng" target="_blank" rel="noopener noreferrer">Yalerima Technologies Limited</a></p>
      <div className={'fd-toast' + (note ? ' is-on' : '')} role="status" aria-live="polite">{note}</div>
    </SiteLayout>
  );
}
// yk-eof
