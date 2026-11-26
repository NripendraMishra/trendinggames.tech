import { PLAYER_MAX_HEALTH, RIFLE_MAX_AMMO } from '../constants.js';

export class HUD {
  constructor() {
    this._el = {
      healthBar:  document.getElementById('health-bar'),
      healthText: document.getElementById('health-text'),
      ammoCount:  document.getElementById('ammo-count'),
      killFeed:   document.getElementById('kill-feed'),
      mineProgress: document.getElementById('mine-progress'),
      mineBar:    document.getElementById('mine-bar'),
      interactPrompt: document.getElementById('interact-prompt'),
      iron:   document.getElementById('count-iron'),
      gold:   document.getElementById('count-gold'),
      silver: document.getElementById('count-silver'),
      bronze: document.getElementById('count-bronze'),
      meat:    document.getElementById('count-meat'),
      wool:    document.getElementById('count-wool'),
      feather: document.getElementById('count-feather'),
      hide:    document.getElementById('count-hide'),
    };
    this._setupListeners();
  }

  _setupListeners() {
    document.addEventListener('inventory-changed', e => this._updateInventory(e.detail));
    document.addEventListener('player-damaged',    e => this._updateHealth(e.detail.health));
    document.addEventListener('player-died',       () => this._onDeath());
  }

  update(player, gun) {
    // Health
    const hp = player.health;
    this._el.healthBar.style.width = `${(hp / PLAYER_MAX_HEALTH) * 100}%`;
    this._el.healthBar.style.background = hp < 30 ? '#e33' : hp < 60 ? '#fa0' : '#5b5';
    this._el.healthText.textContent = hp;

    // Ammo
    if (gun.isReloading) {
      this._el.ammoCount.textContent = `Reloading… ${Math.round(gun.reloadProgress * 100)}%`;
    } else {
      this._el.ammoCount.textContent = `${gun.ammo}/${gun.maxAmmo}`;
    }
  }

  _updateHealth(hp) {
    this._el.healthBar.style.width = `${(hp / PLAYER_MAX_HEALTH) * 100}%`;
    this._el.healthText.textContent = hp;
  }

  _updateInventory(items) {
    if (items.iron   !== undefined) this._el.iron.textContent   = items.iron;
    if (items.gold   !== undefined) this._el.gold.textContent   = items.gold;
    if (items.silver !== undefined) this._el.silver.textContent = items.silver;
    if (items.bronze !== undefined) this._el.bronze.textContent = items.bronze;
    if (items.meat   !== undefined) this._el.meat.textContent   = items.meat;
    if (items.wool   !== undefined) this._el.wool.textContent   = items.wool;
    if (items.feather!== undefined) this._el.feather.textContent= items.feather;
    if (items.hide   !== undefined) this._el.hide.textContent   = items.hide;
  }

  addKill(animalType) {
    const entry = document.createElement('div');
    entry.className = 'kill-entry';
    const names = { rabbit:'Rabbit', deer:'Deer', hen:'Hen', goat:'Goat',
                    lion:'Lion', wolf:'Wolf', tiger:'Tiger' };
    entry.textContent = `🎯 Killed ${names[animalType] ?? animalType}`;
    this._el.killFeed.appendChild(entry);
    setTimeout(() => entry.remove(), 3200);
  }

  setMiningProgress(p) {
    if (p <= 0) {
      this._el.mineProgress.style.display = 'none';
    } else {
      this._el.mineProgress.style.display = 'block';
      this._el.mineBar.style.width = `${p * 100}%`;
    }
  }

  setInteractPrompt(text) {
    const el = this._el.interactPrompt;
    if (text) { el.style.display = 'block'; el.textContent = text; }
    else el.style.display = 'none';
  }

  _onDeath() {
    const overlay = document.getElementById('lock-overlay');
    overlay.classList.remove('hidden');
    overlay.querySelector('h1').textContent = '💀 You Died';
    overlay.querySelector('p').textContent  = 'Reload the page to restart';
  }
}

// ── Loading screen helpers ───────────────────────────────────────────────────
export function setLoadingProgress(msg, p) {
  document.getElementById('loading-msg').textContent = msg;
  document.getElementById('loading-bar').style.width = `${p * 100}%`;
}

export function hideLoading() {
  const el = document.getElementById('loading-overlay');
  el.classList.add('hidden');
  setTimeout(() => el.style.display = 'none', 500);
}
