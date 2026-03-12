// ============================================================
// enemies.js — 敵キャラクター & ウェーブ生成
// 全方向から大量の敵が押し寄せる！
// ============================================================
import * as THREE from 'three';

let _enemyIdCounter = 0;

// ──────────────────────────────────────────────────────────
// EnemyBase
// ──────────────────────────────────────────────────────────
class EnemyBase {
    constructor(scene, position, stats) {
        this.scene = scene;
        this.stats = stats;
        this.hp = stats.maxHp;
        this.alive = true;
        this._id = _enemyIdCounter++;
        this._stunTimer = 0;

        this.group = new THREE.Group();
        this.group.position.copy(position);
        this.position = this.group.position;
        scene.add(this.group);

        this._buildHpBar();
    }

    _buildHpBar() {
        const bg = new THREE.Mesh(
            new THREE.PlaneGeometry(0.8, 0.1),
            new THREE.MeshBasicMaterial({ color: 0x333333, depthTest: false }),
        );
        bg.position.set(0, this.stats.hpBarY ?? 1.8, 0);
        bg.renderOrder = 1;
        this.group.add(bg);

        this._hpMat = new THREE.MeshBasicMaterial({ color: 0x44ff44, depthTest: false });
        this._hpFg = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.08), this._hpMat);
        this._hpFg.position.set(0, this.stats.hpBarY ?? 1.8, 0.001);
        this._hpFg.renderOrder = 2;
        this.group.add(this._hpFg);
    }

    _updateHpBar() {
        const r = Math.max(0, this.hp / this.stats.maxHp);
        this._hpFg.scale.x = r;
        this._hpFg.position.x = (r - 1) * 0.39;
        this._hpMat.color.setHex(r > .5 ? 0x44ff44 : r > .25 ? 0xffaa00 : 0xff2222);
    }

    takeDamage(amount) {
        if (!this.alive) return;
        this.hp -= amount;
        this._stunTimer = 0.1;
        if (this.hp <= 0) { this.hp = 0; this.alive = false; }
    }

    dispose() { this.scene.remove(this.group); }

    update(_dt, _playerPos) { return 0; }
}

// ──────────────────────────────────────────────────────────
// Goblin — 小型雑魚 (高速・低HP)
// ──────────────────────────────────────────────────────────
export class Goblin extends EnemyBase {
    constructor(scene, pos, wave) {
        const s = 1 + wave * 0.12;
        super(scene, pos, {
            maxHp: Math.round(18 * s), speed: 3.8 + wave * 0.15,
            damage: 6 + wave, attackRange: 0.9, attackCooldown: 0.7,
            xp: 3 + wave, coins: 1, radius: 0.4, hpBarY: 1.5,
        });
        this._atkCool = 0;
        this._buildMesh();
    }
    _buildMesh() {
        const m1 = new THREE.MeshLambertMaterial({ color: 0x4caf50 });
        const m2 = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.7, 0.35), m1);
        body.position.y = 0.35;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 5, 4), m1);
        head.position.y = 0.88;
        const ear1 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), m2);
        ear1.position.set(-0.16, 1.05, 0); ear1.rotation.z = 0.6;
        const ear2 = ear1.clone();
        ear2.position.x = 0.16; ear2.rotation.z = -0.6;
        this.group.add(body, head, ear1, ear2);
    }
    update(dt, playerPos) {
        if (!this.alive) return 0;
        this._atkCool -= dt;
        this._updateHpBar();
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > this.stats.attackRange) {
            const inv = 1 / dist;
            this.position.x += dx * inv * this.stats.speed * dt;
            this.position.z += dz * inv * this.stats.speed * dt;
            this.group.rotation.y = Math.atan2(dx, dz);
        } else if (this._atkCool <= 0) {
            this._atkCool = this.stats.attackCooldown;
            return this.stats.damage;
        }
        return 0;
    }
}

// ──────────────────────────────────────────────────────────
// Orc — 重装甲・高HP
// ──────────────────────────────────────────────────────────
export class Orc extends EnemyBase {
    constructor(scene, pos, wave) {
        const s = 1 + wave * 0.15;
        super(scene, pos, {
            maxHp: Math.round(60 * s), speed: 2.2 + wave * 0.08,
            damage: 16 + wave * 2, attackRange: 1.2, attackCooldown: 1.2,
            xp: 10 + wave * 2, coins: 3, radius: 0.65, hpBarY: 2.4,
        });
        this._atkCool = 0;
        this._buildMesh();
    }
    _buildMesh() {
        const m1 = new THREE.MeshLambertMaterial({ color: 0x795548 });
        const m2 = new THREE.MeshLambertMaterial({ color: 0x546358 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.2, 0.6), m1);
        body.position.y = 0.6;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 5), m2);
        head.position.y = 1.45;
        const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.8, 0.28), m1);
        arm1.position.set(-0.62, 0.7, 0);
        const arm2 = arm1.clone(); arm2.position.x = 0.62;
        this.group.add(body, head, arm1, arm2);
        this.group.scale.setScalar(1.2);
    }
    update(dt, playerPos) {
        if (!this.alive) return 0;
        this._atkCool -= dt;
        this._updateHpBar();
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > this.stats.attackRange) {
            const inv = 1 / dist;
            this.position.x += dx * inv * this.stats.speed * dt;
            this.position.z += dz * inv * this.stats.speed * dt;
            this.group.rotation.y = Math.atan2(dx, dz);
        } else if (this._atkCool <= 0) {
            this._atkCool = this.stats.attackCooldown;
            return this.stats.damage;
        }
        return 0;
    }
}

// ──────────────────────────────────────────────────────────
// Archer — 遠距離 (弾発射)
// ──────────────────────────────────────────────────────────
export class Archer extends EnemyBase {
    constructor(scene, pos, wave) {
        const s = 1 + wave * 0.1;
        super(scene, pos, {
            maxHp: Math.round(25 * s), speed: 2.8 + wave * 0.1,
            damage: 10 + wave, preferDist: 10, shootInterval: 2.0,
            xp: 8 + wave, coins: 2, radius: 0.45, hpBarY: 2.0,
        });
        this._shootTimer = 1.0;
        this._buildMesh();
    }
    _buildMesh() {
        const m1 = new THREE.MeshLambertMaterial({ color: 0x8d1515 });
        const m2 = new THREE.MeshLambertMaterial({ color: 0xff5722 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.0, 7), m1);
        body.position.y = 0.5;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), m2);
        head.position.y = 1.15;
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 10, Math.PI), m1);
        bow.position.set(0.35, 0.65, 0); bow.rotation.y = Math.PI / 2;
        this.group.add(body, head, bow);
    }
    update(dt, playerPos, projectiles) {
        if (!this.alive) return 0;
        this._shootTimer -= dt;
        this._updateHpBar();
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        const inv = dist > 0.01 ? 1 / dist : 0;
        this.group.rotation.y = Math.atan2(dx, dz);
        // 距離維持
        if (dist < this.stats.preferDist - 2) {
            this.position.x -= dx * inv * this.stats.speed * dt;
            this.position.z -= dz * inv * this.stats.speed * dt;
        } else if (dist > this.stats.preferDist + 3) {
            this.position.x += dx * inv * this.stats.speed * dt;
            this.position.z += dz * inv * this.stats.speed * dt;
        }
        if (this._shootTimer <= 0 && dist < 18) {
            this._shootTimer = this.stats.shootInterval;
            if (projectiles) {
                const origin = this.position.clone().add(new THREE.Vector3(0, 0.8, 0));
                const dir = new THREE.Vector3(dx * inv, 0, dz * inv);
                const mesh = _makeProjectileMesh(this.scene, origin.clone());
                projectiles.push({ position: origin, direction: dir, speed: 9, damage: this.stats.damage, mesh, alive: true });
            }
        }
        return 0;
    }
}

// ──────────────────────────────────────────────────────────
// BossKing — ウェーブ10 ボス
// ──────────────────────────────────────────────────────────
export class BossKing extends EnemyBase {
    constructor(scene, pos, wave) {
        const s = 1 + (wave - 9) * 0.3;
        super(scene, pos, {
            maxHp: Math.round(1200 * s), speed: 3.2,
            damage: 30 + wave * 2, attackRange: 2.5, attackCooldown: 0.8,
            xp: 200 + wave * 20, coins: 20, radius: 1.5, hpBarY: 4.8,
        });
        this._atkCool = 0;
        this._phase = 1;
        this._chargeDir = new THREE.Vector3();
        this._chargeTimer = 0;
        this._buildMesh();
    }
    _buildMesh() {
        const m1 = new THREE.MeshLambertMaterial({ color: 0x1a0a2e });
        const m2 = new THREE.MeshLambertMaterial({ color: 0xff6f00 });
        const m3 = new THREE.MeshBasicMaterial({ color: 0xff2200, emissive: 0xff2200 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.0, 0.9), m1);
        body.position.y = 1.0;
        const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), m1);
        head.position.y = 2.6;
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.45, 6), m2);
        crown.position.y = 3.3;
        this._eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 4, 3), m3);
        this._eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 4, 3), m3);
        this._eyeL.position.set(-0.18, 2.65, 0.42);
        this._eyeR.position.set(0.18, 2.65, 0.42);
        [-1.1, 1.1].forEach(x => {
            const sh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), m2);
            sh.position.set(x, 1.8, 0);
            this.group.add(sh);
        });
        this.group.add(body, head, crown, this._eyeL, this._eyeR);
        this.group.scale.setScalar(1.4);
    }
    update(dt, playerPos, projectiles) {
        if (!this.alive) return 0;
        this._atkCool -= dt;
        this._updateHpBar();
        const hp_ratio = this.hp / this.stats.maxHp;
        // フェーズ変化
        if (hp_ratio < 0.33 && this._phase < 3) {
            this._phase = 3; this.stats.speed *= 1.3;
            this._eyeL.material.color.setHex(0xff0000); this._eyeR.material.color.setHex(0xff0000);
        } else if (hp_ratio < 0.66 && this._phase < 2) {
            this._phase = 2; this.stats.speed *= 1.15;
        }
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        const inv = dist > 0.01 ? 1 / dist : 0;
        this.group.rotation.y = Math.atan2(dx, dz);
        if (dist > this.stats.attackRange) {
            this.position.x += dx * inv * this.stats.speed * dt;
            this.position.z += dz * inv * this.stats.speed * dt;
        }
        // 弾発射 (フェーズ2以上)
        if (this._phase >= 2 && projectiles) {
            this._atkCool -= 0; // handled separately
        }
        if (this._atkCool <= 0 && dist < this.stats.attackRange) {
            this._atkCool = this.stats.attackCooldown;
            return this.stats.damage;
        }
        return 0;
    }
}

// ──────────────────────────────────────────────────────────
// ウェーブ生成
// ──────────────────────────────────────────────────────────
export function spawnWave(scene, wave, playerPos, mapSize) {
    const enemies = [];
    const isBoss = wave % 10 === 0;

    if (isBoss) {
        const pos = _spawnPos(playerPos, 30, mapSize);
        enemies.push(new BossKing(scene, pos, wave));
        // サポート雑魚
        for (let i = 0; i < 6; i++)
            enemies.push(new Goblin(scene, _spawnPos(playerPos, 20, mapSize), wave));
        return enemies;
    }

    // 通常ウェーブ: 数と種類をウェーブに応じて増加
    const base = 8 + wave * 3;
    for (let i = 0; i < base; i++) {
        const roll = Math.random();
        const pos = _spawnPos(playerPos, 22, mapSize);
        if (wave <= 3 || roll < 0.55) {
            enemies.push(new Goblin(scene, pos, wave));
        } else if (wave <= 6 || roll < 0.78) {
            enemies.push(new Orc(scene, pos, wave));
        } else {
            enemies.push(new Archer(scene, pos, wave));
        }
    }
    return enemies;
}

function _spawnPos(playerPos, minDist, mapSize) {
    for (let t = 0; t < 30; t++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = minDist + Math.random() * 15;
        const x = playerPos.x + Math.cos(angle) * dist;
        const z = playerPos.z + Math.sin(angle) * dist;
        if (Math.abs(x) < mapSize * 0.95 && Math.abs(z) < mapSize * 0.95) return new THREE.Vector3(x, 0, z);
    }
    return new THREE.Vector3(playerPos.x + minDist, 0, playerPos.z);
}

function _makeProjectileMesh(scene, pos) {
    const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 5, 4),
        new THREE.MeshBasicMaterial({ color: 0xff4422 }),
    );
    mesh.position.copy(pos);
    scene.add(mesh);
    return mesh;
}
