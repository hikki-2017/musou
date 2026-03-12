// ============================================================
// player.js — プレイヤーキャラクター
// WASD 自由移動、ダッシュ、スピン入力
// ============================================================
import * as THREE from 'three';

const BASE = {
    maxHp: 100,
    speed: 7.5,
    dashSpeed: 18,
    dashDuration: 0.22,
    dashCooldown: 0.8,
    spinMultiplier: 3.0,   // スピン中の武器速度倍率
    invulnDuration: 0.5,
    radius: 0.5,
};

export class Player {
    constructor(scene, input) {
        this.scene = scene;
        this.input = input;
        this.stats = { ...BASE };
        this.hp = this.stats.maxHp;
        this.alive = true;
        this.kills = 0;
        this.xp = 0;
        this.level = 1;
        this.xpToNext = 20;

        this._dashTimer = 0;
        this._dashCoolTimer = 0;
        this._invulnTimer = 0;
        this._dashDir = new THREE.Vector3();
        this._facing = 0;   // Y軸回転
        this.isSpinning = false;

        this._afterImages = [];

        this._buildMesh();
    }

    _buildMesh() {
        this.group = new THREE.Group();

        const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3d5af1, emissive: 0x3d5af1, emissiveIntensity: 0.15 });
        const headMat = new THREE.MeshLambertMaterial({ color: 0xffd6a5 });
        const cloakMat = new THREE.MeshLambertMaterial({ color: 0x1a237e });
        const accentMat = new THREE.MeshLambertMaterial({ color: 0xf8c64a, emissive: 0xf8c64a, emissiveIntensity: 0.3 });

        // 胴体
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.4), bodyMat);
        body.position.y = 0.5;
        // 頭
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 7, 6), headMat);
        head.position.y = 1.2;
        // マント
        const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 8), cloakMat);
        cloak.position.set(0, 0.25, -0.05);
        // 腰アクセント
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 8), accentMat);
        belt.position.y = 0.44;
        // 肩アクセ
        [-0.36, 0.36].forEach(x => {
            const sh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 5, 4), accentMat);
            sh.position.set(x, 0.85, 0);
            this.group.add(sh);
        });
        // 脚
        [-0.15, 0.15].forEach(x => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.22), cloakMat);
            leg.position.set(x, -0.03, 0);
            this.group.add(leg);
        });

        this.group.add(body, head, cloak, belt);
        this.group.position.set(0, 0, 0);
        this.scene.add(this.group);

        // オーラ (スピン表示用)
        this._auraMat = new THREE.MeshBasicMaterial({ color: 0xf8c64a, transparent: true, opacity: 0, wireframe: true });
        this._aura = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), this._auraMat);
        this.group.add(this._aura);

        this.radius = BASE.radius;
        this.position = this.group.position;
    }

    update(dt) {
        if (!this.alive) return;
        if (this._dashTimer > 0) this._dashTimer -= dt;
        if (this._dashCoolTimer > 0) this._dashCoolTimer -= dt;
        if (this._invulnTimer > 0) this._invulnTimer -= dt;

        this._updateMovement(dt);
        this._updateAfterImages(dt);
        this._updateAura(dt);
    }

    _updateMovement(dt) {
        const inp = this.input;

        // スピン入力 (Space)
        this.isSpinning = inp.isDown('Space');

        if (this._dashTimer > 0) {
            this.position.addScaledVector(this._dashDir, this.stats.dashSpeed * dt);
        } else {
            let dx = 0, dz = 0;
            if (inp.isDown('KeyA') || inp.isDown('ArrowLeft')) dx -= 1;
            if (inp.isDown('KeyD') || inp.isDown('ArrowRight')) dx += 1;
            if (inp.isDown('KeyW') || inp.isDown('ArrowUp')) dz -= 1;
            if (inp.isDown('KeyS') || inp.isDown('ArrowDown')) dz += 1;

            const len = Math.sqrt(dx * dx + dz * dz);
            if (len > 0) {
                dx /= len; dz /= len;
                this.position.x += dx * this.stats.speed * dt;
                this.position.z += dz * this.stats.speed * dt;
                this._facing = Math.atan2(dx, dz);
            }

            // ダッシュ (Shift)
            if (inp.wasJustPressed('ShiftLeft') && this._dashCoolTimer <= 0 && len > 0) {
                this._dashDir.set(dx, 0, dz);
                this._dashTimer = this.stats.dashDuration;
                this._dashCoolTimer = this.stats.dashCooldown;
                this._spawnAfterImage();
            }
        }

        // マップ境界
        const limit = 78;
        this.position.x = THREE.MathUtils.clamp(this.position.x, -limit, limit);
        this.position.z = THREE.MathUtils.clamp(this.position.z, -limit, limit);

        this.group.rotation.y = this._facing;
    }

    _updateAura(dt) {
        const target = this.isSpinning ? 0.45 : 0;
        this._auraMat.opacity += (target - this._auraMat.opacity) * Math.min(1, dt * 8);
        if (this.isSpinning) this._aura.rotation.y += dt * 4;
    }

    _updateAfterImages(dt) {
        for (let i = this._afterImages.length - 1; i >= 0; i--) {
            const img = this._afterImages[i];
            img.lifetime -= dt;
            img.mesh.material.opacity = Math.max(0, img.lifetime / 0.25);
            if (img.lifetime <= 0) {
                this.scene.remove(img.mesh);
                this._afterImages.splice(i, 1);
            }
        }
    }

    _spawnAfterImage() {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, 1.0, 0.4),
            new THREE.MeshBasicMaterial({ color: 0x6688ff, transparent: true, opacity: 0.5 }),
        );
        mesh.position.copy(this.position);
        mesh.position.y += 0.5;
        mesh.rotation.y = this._facing;
        this.scene.add(mesh);
        this._afterImages.push({ mesh, lifetime: 0.25 });
    }

    takeDamage(amount) {
        if (this._invulnTimer > 0 || this._dashTimer > 0 || !this.alive) return false;
        this.hp = Math.max(0, this.hp - amount);
        this._invulnTimer = this.stats.invulnDuration;
        if (this.hp <= 0) this.alive = false;
        return true;
    }

    addXp(amount) {
        this.xp += amount;
        if (this.xp >= this.xpToNext) {
            this.xp -= this.xpToNext;
            this.level++;
            this.xpToNext = Math.round(this.xpToNext * 1.35);
            return true; // レベルアップ
        }
        return false;
    }

    heal(amount) { this.hp = Math.min(this.stats.maxHp, this.hp + amount); }

    applyUpgrade(upg) {
        if (upg.stat === 'maxHp') { this.stats.maxHp += upg.value; this.heal(upg.value); }
        if (upg.stat === 'speed') this.stats.speed *= upg.value;
        if (upg.stat === 'heal') this.heal(upg.value);
    }

    reset() {
        Object.assign(this.stats, BASE);
        this.hp = this.stats.maxHp;
        this.alive = true;
        this.kills = 0;
        this.xp = 0;
        this.level = 1;
        this.xpToNext = 20;
        this._dashTimer = 0;
        this._dashCoolTimer = 0;
        this._invulnTimer = 0;
        this.isSpinning = false;
        this.group.position.set(0, 0, 0);
        this._afterImages.forEach(i => this.scene.remove(i.mesh));
        this._afterImages = [];
    }

    get isDashing() { return this._dashTimer > 0; }
    get isInvulnerable() { return this._invulnTimer > 0 || this._dashTimer > 0; }
}
