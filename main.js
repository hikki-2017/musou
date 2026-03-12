// ============================================================
// main.js — ゲームメインループ (Chain Musou)
// ============================================================
import * as THREE from 'three';
import { World } from './world.js?v=1';
import { Player } from './player.js?v=1';
import { WeaponManager } from './weapons.js?v=1';
import { spawnWave } from './enemies.js?v=1';
import { UIManager } from './ui.js?v=1';

// ─── 設定 ───
const TOTAL_WAVES = 10;   // このウェーブ数クリアで勝利
const WAVE_BREAK = 3.0;  // ウェーブ間インターバル (秒)
const CLEAR_WAVE = 10;   // ボスウェーブ = クリア波

// ─── アップグレードプール ───
const UPGRADE_POOL = [
    // 武器強化
    { id: 'w_dmg', icon: '⚔️', name: '攻撃力UP', desc: '武器ダメージ +30%', rarity: 'common', type: 'weapon', stat: 'damage', value: 1.3 },
    { id: 'w_range', icon: '🔗', name: 'チェーン延長', desc: '武器射程 +25%', rarity: 'common', type: 'weapon', stat: 'range', value: 1.25 },
    { id: 'w_speed', icon: '🌀', name: '旋回速度UP', desc: '武器旋回 +40%', rarity: 'common', type: 'weapon', stat: 'speed', value: 1.4 },
    { id: 'w_add', icon: '⛓️', name: '追加武器', desc: '鎖武器1つ追加', rarity: 'rare', type: 'addWeapon' },
    { id: 'w_exp', icon: '💥', name: '爆発の珠', desc: '命中時に爆発範囲攻撃', rarity: 'epic', type: 'weapon', stat: 'explosive' },
    { id: 'w_bolt', icon: '⚡', name: '雷連鎖', desc: '命中時に雷が連鎖', rarity: 'epic', type: 'weapon', stat: 'lightning' },
    // プレイヤー強化
    { id: 'p_hp', icon: '❤️', name: '最大HP UP', desc: '最大HP +30 & 回復', rarity: 'common', type: 'player', stat: 'maxHp', value: 30 },
    { id: 'p_spd', icon: '💨', name: '移動速度UP', desc: '移動速度 +20%', rarity: 'common', type: 'player', stat: 'speed', value: 1.2 },
    { id: 'p_heal', icon: '💊', name: '緊急回復', desc: 'HP を 50 回復', rarity: 'rare', type: 'player', stat: 'heal', value: 50 },
];

// ─── STATE ───
const STATE = { TITLE: 'TITLE', PLAYING: 'PLAYING', LEVELUP: 'LEVELUP', PAUSE: 'PAUSE', GAMEOVER: 'GAMEOVER', CLEAR: 'CLEAR', WAVEBREAK: 'WAVEBREAK' };

// ─── InputManager ───
class InputManager {
    constructor() {
        this._keys = new Set(); this._just = new Set(); this._onEsc = null;
        window.addEventListener('keydown', e => {
            if (!this._keys.has(e.code)) this._just.add(e.code);
            this._keys.add(e.code);
            if (e.code === 'Escape') this._onEsc?.();
            if (['Space'].includes(e.code)) e.preventDefault();
        });
        window.addEventListener('keyup', e => this._keys.delete(e.code));
    }
    isDown(c) { return this._keys.has(c); }
    wasJustPressed(c) { return this._just.has(c); }
    flush() { this._just.clear(); }
}

// ─── Game ───
class Game {
    constructor() {
        this.state = STATE.TITLE;
        this.wave = 1;

        this._initRenderer();
        this.input = new InputManager();
        this.ui = new UIManager();

        this.scene = null;
        this.camera = null;
        this.player = null;
        this.weapons = null;
        this.enemies = [];
        this.projectiles = [];
        this._waveBreakTimer = 0;
        this._totalKills = 0;

        this._bindUI();
        this._startLoop();
    }

    _initRenderer() {
        this.canvas = document.getElementById('game-canvas');
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        window.addEventListener('resize', () => {
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            if (this.camera) { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); }
        });
    }

    _initScene() {
        this.scene = new THREE.Scene();
        this.world = new World(this.scene);

        this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 120);
        this.camera.position.set(0, 22, 14);
        this.camera.lookAt(0, 0, 0);
    }

    _bindUI() {
        this.ui.btnStart.addEventListener('click', () => this._startGame());
        this.ui.btnPause.addEventListener('click', () => this._pause());
        this.ui.btnResume.addEventListener('click', () => this._resume());
        this.ui.btnToTitle.addEventListener('click', () => this._goTitle());
        this.ui.btnRetry.addEventListener('click', () => this._startGame());
        this.ui.btnGoTitle.addEventListener('click', () => this._goTitle());
        this.ui.btnClearRetry.addEventListener('click', () => this._startGame());
        this.ui.btnClearTitle.addEventListener('click', () => this._goTitle());
        this.input._onEsc = () => {
            if (this.state === STATE.PLAYING) this._pause();
            else if (this.state === STATE.PAUSE) this._resume();
        };
    }

    _startGame() {
        try {
            // シーンをリセット
            if (this.scene) {
                this.weapons?.dispose();
                this.enemies.forEach(e => e.dispose());
                this.projectiles.forEach(p => { if (p.mesh) this.scene.remove(p.mesh); });
                while (this.scene.children.length > 0) this.scene.remove(this.scene.children[0]);
            }

            this._initScene();
            this.player = new Player(this.scene, this.input);
            this.weapons = new WeaponManager(this.scene);
            this.enemies = [];
            this.projectiles = [];
            this.wave = 1;
            this._totalKills = 0;
            this._waveBreakTimer = 0;
            this._acquiredUpgrades = [];

            // 最初のウェーブをスポーン
            this._spawnWave();

            this.canvas.classList.add('gameplay');
            this.state = STATE.PLAYING;
            this.ui.showScreen('hud');
            this.ui.announceWave(`⚔️ Wave ${this.wave}`);
            this.ui.updateWeaponIcons(this.weapons.weaponList);
            this.ui.updateWave(this.wave, 0);
        } catch (err) {
            console.error('[ChainMusou] startGame error:', err);
            const d = document.createElement('div');
            d.style.cssText = 'position:fixed;top:0;left:0;width:100%;background:#c00;color:#fff;padding:12px;z-index:999;font:14px monospace;white-space:pre-wrap;';
            d.textContent = '⚠️ Error:\n' + err.message + '\n' + err.stack;
            document.body.appendChild(d);
        }
    }

    _spawnWave() {
        this.enemies = spawnWave(this.scene, this.wave, this.player.position, this.world.mapSize);
        this.ui.updateWave(this.wave, this._totalKills);
    }

    _pause() { this.state = STATE.PAUSE; this.canvas.classList.remove('gameplay'); this.ui.showScreen('pause'); }
    _resume() { this.state = STATE.PLAYING; this.canvas.classList.add('gameplay'); this.ui.showScreen('hud'); }
    _goTitle() { this.canvas.classList.remove('gameplay'); this.state = STATE.TITLE; this.ui.showScreen('title'); }

    // ─── Level Up ───
    _triggerLevelup() {
        this.state = STATE.LEVELUP;
        this.canvas.classList.remove('gameplay');

        // ランダムに3択
        const pool = [...UPGRADE_POOL];
        const choices = [];
        while (choices.length < 3 && pool.length > 0) {
            const i = Math.floor(Math.random() * pool.length);
            choices.push(pool.splice(i, 1)[0]);
        }

        this.ui.showLevelup(this.player.level, choices, (upg) => {
            this._applyUpgrade(upg);
            this.canvas.classList.add('gameplay');
            this.state = STATE.PLAYING;
            this.ui.showScreen('hud');
        });
    }

    _applyUpgrade(upg) {
        this._acquiredUpgrades.push(upg);
        if (upg.type === 'player') {
            this.player.applyUpgrade(upg);
        } else if (upg.type === 'weapon') {
            // 全武器に適用
            this.weapons.weaponList.forEach(w => w.applyUpgrade(upg.stat, upg.value));
        } else if (upg.type === 'addWeapon') {
            this.weapons.addWeapon({ color: 0xbb86fc });
            this.ui.updateWeaponIcons(this.weapons.weaponList);
        }
    }

    // ─── メインループ ───
    _startLoop() {
        let last = performance.now();
        const loop = (now) => {
            requestAnimationFrame(loop);
            const dt = Math.min((now - last) / 1000, 0.05);
            last = now;

            if (this.state === STATE.PLAYING || this.state === STATE.WAVEBREAK) {
                this._update(dt);
            }

            // カメラをプレイヤーに追従
            if (this.player) {
                const p = this.player.position;
                const cx = p.x * 0.5, cz = p.z * 0.5;
                this.camera.position.x += (cx - this.camera.position.x) * 0.08;
                this.camera.position.z += (cz + 14 - this.camera.position.z) * 0.08;
                this.camera.lookAt(p.x * 0.3, 0, p.z * 0.3);
            }

            if (this.scene && this.camera) this.renderer.render(this.scene, this.camera);
            this.input.flush();
        };
        requestAnimationFrame(loop);
    }

    _update(dt) {
        // ウェーブ間ブレイク
        if (this.state === STATE.WAVEBREAK) {
            this._waveBreakTimer -= dt;
            if (this._waveBreakTimer <= 0) {
                this.wave++;
                if (this.wave > CLEAR_WAVE) {
                    this.state = STATE.CLEAR;
                    this.canvas.classList.remove('gameplay');
                    this.ui.showClear(this.wave - 1, this._totalKills);
                    return;
                }
                this._spawnWave();
                this.state = STATE.PLAYING;
                this.ui.announceWave(this.wave % 10 === 0 ? '⚠️ BOSS WAVE ⚠️' : `⚔️ Wave ${this.wave}`);
            }
            return;
        }

        // プレイヤー更新
        this.player.update(dt);

        // 武器の旋回倍率
        const spinMult = this.player.isSpinning ? this.player.stats.spinMultiplier : 1.0;

        // 武器更新 & ヒット処理
        this.weapons.update(dt, this.player.position, spinMult, new THREE.Vector3(), this.enemies,
            (enemy, damage) => this._onWeaponHit(enemy, damage),
        );

        // 敵AI更新
        for (const e of this.enemies) {
            if (!e.alive) continue;
            const dmg = e.update(dt, this.player.position, this.projectiles);
            if (dmg > 0) {
                if (this.player.takeDamage(dmg)) this.ui.flashDamage();
            }
        }

        // 敵弾更新
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            if (!p.alive) { this.scene.remove(p.mesh); this.projectiles.splice(i, 1); continue; }
            p.position.addScaledVector(p.direction, p.speed * dt);
            p.mesh.position.copy(p.position);
            const dx = p.position.x - this.player.position.x;
            const dz = p.position.z - this.player.position.z;
            if (Math.sqrt(dx * dx + dz * dz) < 0.6) {
                if (this.player.takeDamage(p.damage)) this.ui.flashDamage();
                this.scene.remove(p.mesh); this.projectiles.splice(i, 1);
                continue;
            }
            if (Math.abs(p.position.x) > 90 || Math.abs(p.position.z) > 90) {
                this.scene.remove(p.mesh); this.projectiles.splice(i, 1);
            }
        }

        // 死亡した敵を除去
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            if (!this.enemies[i].alive) {
                const e = this.enemies[i];
                this._totalKills++;
                // XP・レベルアップ
                const leveledUp = this.player.addXp(e.stats.xp ?? 5);
                if (leveledUp) this._triggerLevelup();
                // キルポップ (おおよそのスクリーン座標)
                const wx = window.innerWidth * (0.5 + e.position.x / 80 * 0.35);
                const wy = window.innerHeight * (0.35 - e.position.z / 80 * 0.15);
                this.ui.showKillPopup(wx, wy, `+${e.stats.xp ?? 5}xp`);

                e.dispose();
                this.enemies.splice(i, 1);
            }
        }

        // UI 更新
        this.ui.updateHp(this.player.hp, this.player.stats.maxHp);
        this.ui.updateXp(this.player.xp, this.player.xpToNext, this.player.level);
        this.ui.updateWave(this.wave, this._totalKills);

        // プレイヤー死亡
        if (!this.player.alive) {
            this.state = STATE.GAMEOVER;
            this.canvas.classList.remove('gameplay');
            this.ui.showGameover(this.wave, this._totalKills);
            return;
        }

        // ウェーブクリア判定
        if (this.enemies.length === 0 && this.state === STATE.PLAYING) {
            this.state = STATE.WAVEBREAK;
            this._waveBreakTimer = WAVE_BREAK;
            this.ui.announceWave(`✅ Wave ${this.wave} クリア！`);
        }
    }

    _onWeaponHit(enemy, damage) {
        enemy.takeDamage(damage);
        // ヒットエフェクト (小さな輝き)
        const spark = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 4, 3),
            new THREE.MeshBasicMaterial({ color: 0xf8c64a, transparent: true, opacity: 1 }),
        );
        spark.position.copy(enemy.position);
        spark.position.y = 0.8;
        this.scene.add(spark);
        let t = 0;
        const fade = () => {
            t += 0.05;
            spark.material.opacity = 1 - t;
            spark.scale.setScalar(1 + t * 3);
            if (t < 1) requestAnimationFrame(fade);
            else this.scene.remove(spark);
        };
        requestAnimationFrame(fade);
    }
}

// ─── エントリーポイント ───
try {
    const game = new Game();
    window._game = game;
} catch (err) {
    console.error('[ChainMusou] init error:', err);
    document.body.innerHTML = `<div style="position:fixed;inset:0;background:#111;color:#f66;display:flex;align-items:center;justify-content:center;font:18px monospace;padding:40px;text-align:center">⚠️ 初期化エラー<br><br>${err.message}</div>`;
}
