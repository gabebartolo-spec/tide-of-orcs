/** A bag of pending timeouts that can be cancelled together (TB-219): the fallen report's roll, Heartwood and seal timers. */
export class TimerBag {
  private ids: number[] = [];
  /** Schedule `fn` after `ms` and keep its id. */
  add(fn: () => void, ms: number): void { this.ids.push(setTimeout(fn, ms) as unknown as number); }
  /** Cancel every timer added since the last clear. */
  clear(): void { for (const id of this.ids) clearTimeout(id); this.ids = []; }
  /** Timers added since the last clear (fired ones still count). */
  get size(): number { return this.ids.length; }
}
