// ============================================================
// weapons.js — 鎖武器システム
// キャラにつながれた鎖+球が旋回し周囲の敵を自動攻撃
// ============================================================
import * as THREE from 'three';

// 鎖の珠
const LINK_COUNT = 6;    // チェーンの珠の数
const LINK_RADIUS = 0.12;
const HEAD_RADIUS = 0.28;

export class ChainWeapon {
    /**
     * @param {THREE.Scene} scene
     * @param {object} config
     */
    constructor(scene, config = {}) {
        this.scene = scene;
        this.damage = config.damage ?? 12;
        this.range = config.range ?? 3.2;    // チェーン長さ
        this.speed = config.speed ?? 2.5;    // 旋回角速度 (rad/s)
        this.color = config.color ?? 0xf8c64a;
        this.piercing = config.piercing ?? false;
        this.explosive = config.explosive ?? false;
        this.lightning = config.lightning ?? false;
        this.hitCooldown = config.hitCooldown ?? 0.5;   // 同一敵への再ヒット間隔

        this._angle = Math.random() * Math.PI * 2;
        this._hitTimers = new Map();  // enemyId -> cooldownTimer
        this._spinBonus = 0;          // スピン中は追加速度

        this._buildMeshes();
    }

    _buildMeshes() {
        const headMat = new THREE.MeshLambertMaterial({ color: this.color, emissive: this.color, emissiveIntensity: 0.4 });
        const linkMat = new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.65 });

        this.head = new THREE.Mesh(new THREE.DodecahedronGeometry(HEAD_RADIUS, 0), headMat);
        this.scene.add(this.head);

        this.links = [];
        for (let i = 0; i < LINK_COUNT; i++) {
            const link = new THREE.Mesh(new THREE.SphereGeometry(LINK_RADIUS, 4, 3), linkMat);
            this.scene.add(link);
            this.links.push(link);
        }

        // 爆発用リング
        if (this.explosive) {
            this._explodeMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0, wireframe: false });
            this._explodeRing = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), this._explodeMat);
            this._explodeRing.visible = false;
            this.scene.add(this._explodeRing);
        }

        // 雷オーラ
        if (this.lightning) {
            const lMat = new THREE.MeshBasicMaterial({ color: 0x88aaff, transparent: true, opacity: 0.5, wireframe: true });
            this._lightningAura = new THREE.Mesh(new THREE.SphereGeometry(HEAD_RADIUS * 1.8, 5, 4), lMat);
            this.head.add(this._lightningAura);
        }
    }

    /**
     * 毎フレーム更新
     * @param {number} dt
     * @param {THREE.Vector3} ownerPos  プレイヤー位置
     * @param {number} spinMult         スピン入力倍率 (通常=1, スピン中=3)
     * @param {THREE.Vector3} moveDir   移動方向 (振り子効果)
     * @param {Array} enemies           敵配列
     * @param {Function} onHit          ヒットコールバック (enemy, damage)
     */
    update(dt, ownerPos, spinMult, moveDir, enemies, onHit) {
        // ヒットクールダウン更新
        this._hitTimers.forEach((t, id) => {
            this._hitTimers.set(id, t - dt);
            if (t - dt <= 0) this._hitTimers.delete(id);
        });

        // 角速度: 基本 + スピン + (移動方向に応じた揺れは省略しシンプルに)
        this._angle += this.speed * spinMult * dt;

        // ヘッド位置
        const hx = ownerPos.x + Math.cos(this._angle) * this.range;
        const hz = ownerPos.z + Math.sin(this._angle) * this.range;
        this.head.position.set(hx, 0.6, hz);
        this.head.rotation.y = this._angle;

        // チェーン
        for (let i = 0; i < this.links.length; i++) {
            const t = (i + 1) / (this.links.length + 1);
            this.links[i].position.set(
                ownerPos.x + Math.cos(this._angle) * this.range * t,
                0.5,
                ownerPos.z + Math.sin(this._angle) * this.range * t,
            );
        }

        // ヒット判定
        const headPos = this.head.position;
        for (const enemy of enemies) {
            if (!enemy.alive) continue;
            const id = enemy._id;
            if (this._hitTimers.has(id)) continue;

            const dx = enemy.position.x - headPos.x;
            const dz = enemy.position.z - headPos.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < HEAD_RADIUS + (enemy.stats?.radius ?? 0.5)) {
                this._hitTimers.set(id, this.hitCooldown);
                onHit(enemy, this.damage);

                if (this.explosive) this._triggerExplosion(headPos, enemies, onHit);
                if (this.lightning) this._chainLightning(enemy, enemies, onHit, 3);
            }
        }
    }

    _triggerExplosion(pos, enemies, onHit) {
        if (!this.explosive) return;
        const radius = 2.5;
        for (const enemy of enemies) {
            if (!enemy.alive) continue;
            const dx = enemy.position.x - pos.x;
            const dz = enemy.position.z - pos.z;
            if (Math.sqrt(dx * dx + dz * dz) < radius) {
                onHit(enemy, this.damage * 0.6);
            }
        }
        // 爆発エフェクト
        this._explodeRing.position.copy(pos);
        this._explodeRing.visible = true;
        this._explodeMat.opacity = 0.8;
        this._explodeScale = 0;
        this._exploding = true;
    }

    _chainLightning(origin, enemies, onHit, jumps) {
        if (jumps <= 0) return;
        let closest = null, minD = 5;
        for (const e of enemies) {
            if (!e.alive || e === origin) continue;
            const dx = e.position.x - origin.position.x;
            const dz = e.position.z - origin.position.z;
            const d = Math.sqrt(dx * dx + dz * dz);
            if (d < minD) { minD = d; closest = e; }
        }
        if (closest) {
            onHit(closest, this.damage * 0.4);
            this._chainLightning(closest, enemies, onHit, jumps - 1);
        }
    }

    updateExplosion(dt) {
        if (!this._exploding || !this.explosive) return;
        this._explodeScale = (this._explodeScale || 0) + dt * 6;
        const s = this._explodeScale;
        this._explodeRing.scale.setScalar(s);
        this._explodeMat.opacity = Math.max(0, 0.8 - s * 0.3);
        if (s > 3) { this._exploding = false; this._explodeRing.visible = false; }
    }

    dispose() {
        this.scene.remove(this.head);
        this.links.forEach(l => this.scene.remove(l));
        if (this.explosive) this.scene.remove(this._explodeRing);
    }

    applyUpgrade(stat, value) {
        if (stat === 'damage') this.damage = Math.round(this.damage * value);
        if (stat === 'range') this.range *= value;
        if (stat === 'speed') this.speed *= value;
        if (stat === 'piercing') this.piercing = true;
        if (stat === 'explosive') this.explosive = true;
        if (stat === 'lightning') this.lightning = true;
    }
}

// ──────────────────────────────────────────────────────────
// WeaponManager — 複数武器を管理
// ──────────────────────────────────────────────────────────
export class WeaponManager {
    constructor(scene) {
        this.scene = scene;
        this.weapons = [];
        this._nextId = 0;
        // 初期武器を追加
        this.addWeapon({ color: 0xf8c64a });
    }

    addWeapon(config = {}) {
        // 複数武器は等間隔に配置
        const w = new ChainWeapon(this.scene, config);
        w._id = this._nextId++;
        // 角度オフセット
        const count = this.weapons.length + 1;
        this.weapons.forEach((existing, i) => {
            existing._angle = (i / count) * Math.PI * 2;
        });
        w._angle = ((count - 1) / count) * Math.PI * 2;
        this.weapons.push(w);
        return w;
    }

    update(dt, ownerPos, spinMult, moveDir, enemies, onHit) {
        for (const w of this.weapons) {
            w.update(dt, ownerPos, spinMult, moveDir, enemies, onHit);
            w.updateExplosion(dt);
        }
    }

    dispose() { this.weapons.forEach(w => w.dispose()); this.weapons = []; }

    get weaponList() { return this.weapons; }
}
