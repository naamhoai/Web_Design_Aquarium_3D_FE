import { useCallback, useState } from 'react';
import type { Design } from './design';

interface History { past: Design[]; now: Design; future: Design[] }
const LIMIT = 60;

/** Bản thiết kế kèm hoàn tác / làm lại. */
export function useDesign(initial: () => Design) {
  const [h, setH] = useState<History>(() => ({ past: [], now: initial(), future: [] }));

  /** Thay đổi thành một bước hoàn tác. */
  const change = useCallback((fn: (d: Design) => Design) => setH((s) => {
    const now = fn(s.now);
    return now === s.now ? s : { past: [...s.past, s.now].slice(-LIMIT), now, future: [] };
  }), []);
  /** Ghi mốc hoàn tác trước một thao tác liên tục (kéo, trượt). */
  const checkpoint = useCallback(() => setH((s) => ({ past: [...s.past, s.now].slice(-LIMIT), now: s.now, future: [] })), []);
  /** Cập nhật trong lúc kéo, không tạo thêm mốc. */
  const live = useCallback((fn: (d: Design) => Design) => setH((s) => ({ ...s, now: fn(s.now) })), []);
  const undo = useCallback(() => setH((s) => (s.past.length
    ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], future: [s.now, ...s.future] } : s)), []);
  const redo = useCallback(() => setH((s) => (s.future.length
    ? { past: [...s.past, s.now], now: s.future[0], future: s.future.slice(1) } : s)), []);

  return { design: h.now, change, checkpoint, live, undo, redo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}
