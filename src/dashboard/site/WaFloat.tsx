import { useEffect, useRef, useState } from 'react';
import { FaWhatsapp } from 'react-icons/fa6';

/**
 * The small WhatsApp button. It leaves after the chosen time without a touch,
 * and comes back whenever the visitor scrolls to the end of the page.
 */
export default function WaFloat({ href, hideAfter }: { href: string; hideAfter: number }) {
  const [show, setShow] = useState(true);
  const atEnd = useRef(false);
  const timer = useRef(0);
  useEffect(() => {
    const stop = (): void => window.clearTimeout(timer.current);
    const start = (): void => {
      stop();
      if (hideAfter > 0) timer.current = window.setTimeout(() => { if (!atEnd.current) setShow(false); }, hideAfter * 1000);
    };
    const check = (): void => {
      const y = window.scrollY;
      const end = y > 200 && window.innerHeight + y >= document.documentElement.scrollHeight - 160;
      if (end === atEnd.current) return;
      atEnd.current = end;
      if (end) { stop(); setShow(true); } else start();
    };
    let raf = 0;
    const onScroll = (): void => { if (raf) return; raf = window.requestAnimationFrame(() => { raf = 0; check(); }); };
    start();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => { stop(); if (raf) window.cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [hideAfter]);
  const touched = (): void => {
    window.clearTimeout(timer.current);
    if (hideAfter > 0 && !atEnd.current) timer.current = window.setTimeout(() => { if (!atEnd.current) setShow(false); }, hideAfter * 1000);
  };
  return (
    <a className={'st-wa' + (show ? ' is-on' : '')} href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp"
      aria-hidden={!show} tabIndex={show ? 0 : -1} onPointerDown={touched} onPointerEnter={touched} onFocus={touched}>
      <FaWhatsapp size={20} aria-hidden="true" />
    </a>
  );
}
// yk-eof
