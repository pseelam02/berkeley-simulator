/**
 * Keyboard state for movement. Uses physical key positions (`event.code`), so
 * WASD works on any keyboard layout. Keys pressed while typing in a text field
 * are ignored.
 */
const pressed = new Set<string>();
let jumpPressedAt = -Infinity;
let bikeToggles = 0;

const MOVEMENT_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight',
]);

export function isTyping(): boolean {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

const has = (a: string, b: string) => pressed.has(a) || pressed.has(b);

export const keyboard = {
  /** -1 (left) .. 1 (right) */
  strafe(): number {
    return (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
  },
  /** -1 (back) .. 1 (forward) */
  forward(): number {
    return (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
  },
  sprint(): boolean {
    return has('ShiftLeft', 'ShiftRight');
  },
  /**
   * True once per jump press, if the press happened within `bufferMs`. Leaving
   * the press unconsumed lets a jump pressed just before landing still fire.
   */
  consumeJump(bufferMs: number): boolean {
    if (performance.now() - jumpPressedAt > bufferMs) return false;
    jumpPressedAt = -Infinity;
    return true;
  },
  /** True once for each press of B since the last call. */
  consumeBikeToggle(): boolean {
    if (bikeToggles === 0) return false;
    bikeToggles = 0;
    return true;
  },
  releaseAll(): void {
    pressed.clear();
    jumpPressedAt = -Infinity;
  },
};

/** Starts listening for movement keys. Returns a function that stops listening. */
export function attachKeyboard(): () => void {
  const onDown = (e: KeyboardEvent) => {
    if (e.code === 'KeyB' && !e.repeat && !isTyping() && !e.metaKey && !e.ctrlKey && !e.altKey) bikeToggles++;
    if (!MOVEMENT_CODES.has(e.code) || isTyping() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.code === 'Space' && !e.repeat) jumpPressedAt = performance.now();
    pressed.add(e.code);
  };
  const onUp = (e: KeyboardEvent) => {
    pressed.delete(e.code);
  };
  const clear = () => keyboard.releaseAll();

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  return () => {
    window.removeEventListener('keydown', onDown);
    window.removeEventListener('keyup', onUp);
    window.removeEventListener('blur', clear);
    document.removeEventListener('visibilitychange', clear);
    clear();
  };
}
