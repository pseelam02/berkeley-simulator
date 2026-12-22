import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { CHAT } from '../../shared/constants';
import { net } from '../net/NetworkClient';
import { useChat, type ChatLine } from '../state/chat';
import { useSession } from '../state/session';

/** How long a line stays visible while the chat is collapsed. */
const VISIBLE_MS = 12000;
const NAME_COLORS = ['#ffd166', '#8ecae6', '#f4a261', '#b5e48c', '#cdb4db', '#ffafcc', '#90e0ef', '#e9c46a'];

function nameColor(line: ChatLine): string {
  if (line.self) return '#fdb515';
  return NAME_COLORS[(line.from ?? 0) % NAME_COLORS.length];
}

function Line({ line }: { line: ChatLine }) {
  if (line.kind === 'system') return <li className="chat-line chat-line--system">{line.text}</li>;
  return (
    <li className="chat-line">
      <span className="chat-name" style={{ color: nameColor(line) }}>
        {line.name}
      </span>
      <span className="chat-text">{line.text}</span>
    </li>
  );
}

/**
 * Global text chat. Collapsed, it shows only recent lines, which fade away.
 * Enter opens it; Enter again sends and returns to the game; Esc closes it.
 */
export function Chat() {
  const muted=useChat(s=>s.muted);
  const hidden=useChat(s=>s.hidden);
  const all=useChat(s=>s.lines);
  const lines=all.filter(line=>line.self || !line.name || !muted.includes(line.name));
  const open = useChat((s) => s.open);
  const notice = useChat((s) => s.notice);
  const joined = useSession((s) => s.joined);
  const [draft, setDraft] = useState('');
  const [now, setNow] = useState(() => performance.now());
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // While collapsed, tick so old lines drop out of view.
  useEffect(() => {
    if (open) return;
    const id = window.setInterval(() => setNow(performance.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (open) input.current?.focus();
    else input.current?.blur();
  }, [open]);

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, open]);

  const close = () => {
    setDraft('');
    useChat.getState().setOpen(false);
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) {
      close();
      return;
    }
    if (!joined) {
      useChat.getState().setNotice('You are offline. Chat will work again once the server is reachable.');
      return;
    }
    const result = await net.sendChat(text);
    if (result.ok) {
      close();
    } else if (result.error === 'rate-limited') {
      useChat.getState().setNotice('Slow down a little. Try again in a few seconds.');
    } else if (result.error === 'empty') {
      close();
    } else {
      useChat.getState().setNotice('Message not sent. The connection may have dropped.');
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  const shown = open ? lines : hidden ? [] : lines.filter((l) => now - l.at < VISIBLE_MS).slice(-6);

  return (
    <div className={`chat${open ? ' chat--open' : ''}`}>
      <ul ref={list} className="chat-lines" aria-live="polite">
        {shown.map((line) => (
          <Line key={line.key} line={line} />
        ))}
      </ul>
      {open ? (
        <form className="chat-form" onSubmit={send}>
          <input
            ref={input}
            className="chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={CHAT.maxLength}
            aria-label="Public room chat"
            enterKeyHint="send"
            placeholder="Public room chat…"
            autoComplete="off"
            data-testid="chat-input"
          />
          <button className="chat-send" type="submit" disabled={!draft.trim()}>Send</button>
          <button className="chat-close" type="button" onClick={close} aria-label="Close chat">×</button>
          {notice && <p className="chat-notice">{notice}</p>}
        </form>
      ) : (
        <button className="chat-prompt" type="button" onClick={() => useChat.getState().setOpen(true)}>
          Chat <kbd>Enter</kbd>
        </button>
      )}
    </div>
  );
}
