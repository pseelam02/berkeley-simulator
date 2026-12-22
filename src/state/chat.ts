import { create } from 'zustand';

export interface ChatLine {
  key: string;
  kind: 'user' | 'system';
  /** Sender's player id for user messages. */
  from?: number;
  name?: string;
  text: string;
  /** Local time the line was added (performance.now()), used to fade old lines. */
  at: number;
  self?: boolean;
}

interface ChatState {
  muted: string[];
  hidden: boolean;
  lines: ChatLine[];
  open: boolean;
  /** Short notice under the input, e.g. when the server rate-limits the player. */
  notice: string;
  push: (line: Omit<ChatLine, 'key' | 'at'> & { key?: string }) => void;
  setOpen: (open: boolean) => void;
  setNotice: (notice: string) => void;
  clear: () => void;
}

const MAX_LINES = 120;
let counter = 0;

export const useChat = create<ChatState>()((set) => ({
  muted: [],
  hidden: false,
  lines: [],
  open: false,
  notice: '',
  push: (line) =>
    set((s) => {
      const key = line.key ?? `local-${++counter}`;
      if (s.lines.some((l) => l.key === key)) return s;
      const next = [...s.lines, { ...line, key, at: performance.now() }];
      return { lines: next.length > MAX_LINES ? next.slice(next.length - MAX_LINES) : next };
    }),
  setOpen: (open) => set({ open, notice: '' }),
  setNotice: (notice) => set({ notice }),
  clear: () => set({ lines: [] }),
}));
