// ============================================================
// world.js — 地形マップ生成 (無双ゲーム用)
// ============================================================
import * as THREE from 'three';

const MAP_SIZE = 80;   // マップの広さ (半径)
const NUM_ROCKS = 35;
const NUM_TREES = 50;

export class World {
    constructor(scene) {
        this.scene = scene;
        this._buildLights();
        this._buildSky();
        this._buildGround();
        this._buildDecorations();
        this._buildBoundaryWalls();
    }

    _buildLights() {
        const ambient = new THREE.AmbientLight(0xffe4c0, 0.75);
        this.scene.add(ambient);
        const sun = new THREE.DirectionalLight(0xfffaea, 1.1);
        sun.position.set(20, 40, 10);
        this.scene.add(sun);
        const fill = new THREE.DirectionalLight(0xc8d0ff, 0.25);
        fill.position.set(-20, 10, -20);
        this.scene.add(fill);
    }

    _buildSky() {
        this.scene.background = new THREE.Color(0x1a0a2e);
        this.scene.fog = new THREE.Fog(0x1a0a2e, 60, 100);
    }

    _buildGround() {
        const geo = new THREE.PlaneGeometry(MAP_SIZE * 2, MAP_SIZE * 2, 32, 32);
        // バーテックスカラーで暗い草原風
        const pos = geo.attributes.position;
        const colors = [];
        const c1 = new THREE.Color(0x1c3a1c);
        const c2 = new THREE.Color(0x2d5a2d);
        for (let i = 0; i < pos.count; i++) {
            const t = Math.random();
            const c = c1.clone().lerp(c2, t);
            colors.push(c.r, c.g, c.b);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
        const ground = new THREE.Mesh(geo, mat);
        ground.rotation.x = -Math.PI / 2;
        this.scene.add(ground);
    }

    _buildDecorations() {
        const rockMat = new THREE.MeshLambertMaterial({ color: 0x4a4060 });
        const treeTrunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3d2e });
        const treeLeafMat = new THREE.MeshLambertMaterial({ color: 0x1e4d2b });
        const treeLeafMat2 = new THREE.MeshLambertMaterial({ color: 0x2d6b3a });

        for (let i = 0; i < NUM_ROCKS; i++) {
            const s = 0.4 + Math.random() * 0.9;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
            const [x, z] = this._randomMapPos(8, MAP_SIZE * 0.9);
            rock.position.set(x, s * 0.5, z);
            rock.rotation.set(Math.random(), Math.random(), Math.random());
            this.scene.add(rock);
        }

        for (let i = 0; i < NUM_TREES; i++) {
            const sc = 0.7 + Math.random() * 1.0;
            const [x, z] = this._randomMapPos(12, MAP_SIZE * 0.95);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.2, .28, 1.6 * sc, 6), treeTrunkMat);
            trunk.position.set(x, .8 * sc, z);
            this.scene.add(trunk);
            const leafMat = Math.random() > 0.5 ? treeLeafMat : treeLeafMat2;
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.1 * sc, 2.2 * sc, 7), leafMat);
            leaf.position.set(x, 2.2 * sc + .8 * sc, z);
            this.scene.add(leaf);
        }
    }

    _buildBoundaryWalls() {
        const wallMat = new THREE.MeshLambertMaterial({ color: 0x2a1a4a, transparent: true, opacity: 0.6 });
        const h = 4;
        const s = MAP_SIZE;
        const walls = [
            { pos: [0, h / 2, -s], scale: [s * 2, h, 1] },
            { pos: [0, h / 2, s], scale: [s * 2, h, 1] },
            { pos: [-s, h / 2, 0], scale: [1, h, s * 2] },
            { pos: [s, h / 2, 0], scale: [1, h, s * 2] },
        ];
        walls.forEach(({ pos, scale }) => {
            const w = new THREE.Mesh(new THREE.BoxGeometry(...scale), wallMat);
            w.position.set(...pos);
            this.scene.add(w);
        });
    }

    // プレイヤーのスポーン位置から minDist 以上離れた場所
    _randomMapPos(minDist, maxDist) {
        for (let t = 0; t < 20; t++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = minDist + Math.random() * (maxDist - minDist);
            const x = Math.cos(angle) * dist;
            const z = Math.sin(angle) * dist;
            if (Math.abs(x) < MAP_SIZE && Math.abs(z) < MAP_SIZE) return [x, z];
        }
        return [minDist * 1.5, minDist * 1.5];
    }

    get mapSize() { return MAP_SIZE; }
}
