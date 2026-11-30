/** Metadata-only history. File objects stay shared; no video bytes are cloned. */
export class CreationHistory<T> {
  private past: T[] = [];
  private future: T[] = [];
  private present: T | null = null;
  private group = '';
  private time = 0;
  private key: (value: T) => string;
  private revision = 0;
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  getSnapshot = () => this.revision;
  private notify() { this.revision++; this.listeners.forEach(listener => listener()); }
  constructor(key: (value: T) => string) { this.key = key; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  reset() { this.past = []; this.future = []; this.present = null; this.group = ''; this.notify(); }
  hydrate(map: (value: T) => T) {
    this.past = this.past.map(map);
    this.future = this.future.map(map);
    if (this.present) this.present = map(this.present);
  }
  record(value: T, group = '', time = Date.now()) {
    if (this.present === null || this.key(this.present) === this.key(value)) {
      this.present = value;
      return;
    }
    if (!group || group !== this.group || time - this.time > 400)
      this.past = [...this.past.slice(-39), this.present];
    this.present = value;
    this.future = [];
    this.group = group;
    this.time = time;
    this.notify();
  }
  undo() {
    const value = this.past.pop();
    if (value === undefined || this.present === null) return null;
    this.future.push(this.present); this.present = value; this.group = '';
    this.notify();
    return value;
  }
  redo() {
    const value = this.future.pop();
    if (value === undefined || this.present === null) return null;
    this.past.push(this.present); this.present = value; this.group = '';
    this.notify();
    return value;
  }
}
