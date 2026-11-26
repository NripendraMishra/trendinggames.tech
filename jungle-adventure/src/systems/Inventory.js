import { ITEM } from '../constants.js';

export class Inventory {
  constructor() {
    this._items = {};
    for (const v of Object.values(ITEM)) this._items[v] = 0;
  }

  add(type, count = 1) {
    if (!(type in this._items)) this._items[type] = 0;
    this._items[type] += count;
    document.dispatchEvent(new CustomEvent('inventory-changed', { detail: this._items }));
  }

  remove(type, count = 1) {
    if (!(type in this._items)) return false;
    if (this._items[type] < count) return false;
    this._items[type] -= count;
    document.dispatchEvent(new CustomEvent('inventory-changed', { detail: this._items }));
    return true;
  }

  get(type) { return this._items[type] ?? 0; }
  getAll()  { return { ...this._items }; }
}
