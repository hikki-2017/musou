// ============================================================
// ui.js — UI管理
// ============================================================
export class UIManager {
    constructor() {
        this.screens = {
            title: document.getElementById('screen-title'),
            hud: document.getElementById('screen-hud'),
            levelup: document.getElementById('screen-levelup'),
            pause: document.getElementById('screen-pause'),
            gameover: document.getElementById('screen-gameover'),
            clear: document.getElementById('screen-clear'),
        };

        this._hpBar = document.getElementById('hud-hp-bar');
        this._hpText = document.getElementById('hud-hp-text');
        this._xpBar = document.getElementById('hud-xp-bar');
        this._levelText = document.getElementById('hud-level-text');
        this._waveText = document.getElementById('hud-wave-text');
        this._killText = document.getElementById('hud-kill-text');
        this._weaponsHud = document.getElementById('hud-weapons');
        this._announce = document.getElementById('wave-announce');
        this._killPopCon = document.getElementById('kill-popup-container');
        this._dmgFlash = document.getElementById('damage-flash');

        this.btnStart = document.getElementById('btn-start');
        this.btnPause = document.getElementById('btn-pause');
        this.btnResume = document.getElementById('btn-resume');
        this.btnToTitle = document.getElementById('btn-to-title');
        this.btnRetry = document.getElementById('btn-retry');
        this.btnGoTitle = document.getElementById('btn-go-title');
        this.btnClearRetry = document.getElementById('btn-clear-retry');
        this.btnClearTitle = document.getElementById('btn-clear-title');

        this.onLevelupSelect = null;
    }

    showScreen(name) {
        Object.entries(this.screens).forEach(([k, el]) => el.classList.toggle('active', k === name));
    }

    // HUD 更新
    updateHp(hp, max) {
        const pct = Math.max(0, hp / max * 100);
        this._hpBar.style.width = pct + '%';
        this._hpBar.style.background =
            pct > 50 ? 'linear-gradient(90deg,#e74c3c,#ff6b6b)' :
                pct > 25 ? 'linear-gradient(90deg,#e67e22,#f39c12)' :
                    'linear-gradient(90deg,#c0392b,#e74c3c)';
        this._hpText.textContent = `${Math.ceil(hp)}/${max}`;
    }

    updateXp(xp, xpToNext, level) {
        this._xpBar.style.width = (xp / xpToNext * 100) + '%';
        this._levelText.textContent = `Lv.${level}`;
    }

    updateWave(wave, kills) {
        this._waveText.textContent = `Wave ${wave}`;
        this._killText.textContent = `💀 ${kills}`;
    }

    updateWeaponIcons(weapons) {
        this._weaponsHud.innerHTML = '';
        const icons = ['⛓️', '🔵', '⚡', '💥', '🌀', '🔮'];
        weapons.forEach((_, i) => {
            const d = document.createElement('div');
            d.className = 'weapon-icon';
            d.textContent = icons[i % icons.length];
            this._weaponsHud.appendChild(d);
        });
    }

    // レベルアップ
    showLevelup(level, choices, onSelect) {
        this.onLevelupSelect = onSelect;
        document.getElementById('levelup-level').textContent =
            `Lv.${level} に上がった！強化を選べ`;

        const container = document.getElementById('levelup-cards');
        container.innerHTML = '';
        choices.forEach(upg => {
            const card = document.createElement('div');
            card.className = 'upgrade-card';
            card.innerHTML = `
        <div class="upgrade-card-icon">${upg.icon}</div>
        <div class="upgrade-card-name">${upg.name}</div>
        <div class="upgrade-card-desc">${upg.desc}</div>
        <div class="upgrade-card-rarity rarity-${upg.rarity}">${this._rarityLabel(upg.rarity)}</div>
      `;
            card.addEventListener('click', () => {
                if (this.onLevelupSelect) this.onLevelupSelect(upg);
            });
            container.appendChild(card);
        });
        this.showScreen('levelup');
    }

    _rarityLabel(r) {
        return { common: '◆ COMMON', rare: '◆◆ RARE', epic: '◆◆◆ EPIC' }[r] || r;
    }

    // ウェーブアナウンス
    announceWave(text) {
        this._announce.textContent = text;
        this._announce.classList.remove('show');
        void this._announce.offsetWidth;
        this._announce.classList.add('show');
    }

    // ダメージフラッシュ
    flashDamage() {
        this._dmgFlash.classList.remove('flash');
        void this._dmgFlash.offsetWidth;
        this._dmgFlash.classList.add('flash');
    }

    // キルポップアップ
    showKillPopup(screenX, screenY, text) {
        const el = document.createElement('div');
        el.className = 'kill-popup';
        el.style.left = screenX + 'px';
        el.style.top = screenY + 'px';
        el.textContent = text;
        this._killPopCon.appendChild(el);
        setTimeout(() => el.remove(), 1200);
    }

    showGameover(wave, kills) {
        document.getElementById('gameover-stats').innerHTML =
            `到達ウェーブ: ${wave}<br>総キル数: ${kills}`;
        this.showScreen('gameover');
    }

    showClear(wave, kills) {
        document.getElementById('clear-stats').innerHTML =
            `クリアウェーブ: ${wave}<br>総キル数: ${kills}`;
        this.showScreen('clear');
    }
}
