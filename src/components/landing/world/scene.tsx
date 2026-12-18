"use client";
/**
 * The Clarity World (WebGL). Loaded lazily by HeroWorld; never on app pages.
 *
 * The scene tells the product's story:
 *   - On the left, fragments of a vague client request ("modern?", "ASAP", "budget?") drift in a cloud.
 *   - They stream through the Clarity Lens in the centre (the Clarity Engine: click it to learn how it works).
 *   - They come out ordered, landing on six glass layers: the six dimensions of an agreed scope.
 *     Confirmed parts are green, unclear parts amber, and missing parts stay empty outlines (nothing lands there).
 *   - In front, the five stages stand on plinths along the workflow path. Each has a real DOM button label,
 *     so keyboard and screen-reader users get the same actions as pointer users.
 * This is illustration, not data: it shows how BriefReady works, not a real project.
 */
import { Billboard, Environment, Lightformer, MeshReflectorMaterial, RoundedBox, Sparkles } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { PORTALS } from "./portals";

const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
const easeIn = (t: number) => Math.pow(Math.min(Math.max(t, 0), 1), 2);
const LENS = new THREE.Vector3(0, 2.35, -0.4);
const COL = { confirmed: new THREE.Color("#5cc28f"), unclear: new THREE.Color("#e3a24c"), vague: new THREE.Color("#b88a92") };

/** Stage plinths sit on a gentle arc in front of the lens, shifted right so the first clears the headline. */
const STAGE_POS = PORTALS.map((_, i) => new THREE.Vector3(0.45 + (i - 2) * 1.32, 0, 2.35 - Math.abs(i - 2) * 0.28));

/* ---------- shared textures ---------- */
let _glow: THREE.Texture | null = null;
function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,196,150,0.95)");
  r.addColorStop(0.35, "rgba(255,150,100,0.35)");
  r.addColorStop(1, "rgba(255,140,90,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  _glow = new THREE.CanvasTexture(c);
  return _glow;
}

/** A word from a vague request, drawn on a small glass tag. */
function wordTexture(word: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const draw = () => {
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, 512, 128);
    g.font = "500 52px 'IBM Plex Mono', ui-monospace, monospace";
    const w = Math.min(492, g.measureText(`“${word}”`).width + 56);
    const x = (512 - w) / 2;
    g.beginPath();
    if (g.roundRect) g.roundRect(x, 14, w, 100, 30); else g.rect(x, 14, w, 100);
    g.fillStyle = "rgba(60,34,46,0.72)";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "rgba(255,214,190,0.55)";
    g.stroke();
    g.fillStyle = "rgba(255,236,224,0.92)";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(`“${word}”`, 256, 66);
    tex.needsUpdate = true;
  };
  draw();
  if (typeof document !== "undefined" && document.fonts) document.fonts.ready.then(draw).catch(() => {});
  return tex;
}

/* ---------- the vague request: drifting word tags ---------- */
const WORDS = ["modern?", "launch soon", "ASAP", "all the features", "pages?", "budget?", "who approves?", "look professional"];
function WordCloud({ intro, reduce, mobile }: { intro: React.RefObject<number>; reduce: boolean; mobile: boolean }) {
  const items = useMemo(() => {
    const list = mobile ? WORDS.slice(0, 5) : WORDS;
    return list.map((w, i) => ({
      w,
      tex: wordTexture(w),
      base: new THREE.Vector3(-3.1 + (i % 3) * 0.9 + (i % 2) * 0.3, 1.25 + ((i * 37) % 5) * 0.55, -1.6 + ((i * 53) % 4) * 0.55),
      phase: i * 1.7,
      scale: 0.95 + ((i * 29) % 4) * 0.08,
    }));
  }, [mobile]);
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const a = ease(intro.current / 1.2);
    items.forEach((it, i) => {
      const m = refs.current[i];
      if (!m) return;
      const d = reduce ? 0 : 1;
      m.position.set(it.base.x + Math.sin(t * 0.35 + it.phase) * 0.18 * d, it.base.y + Math.sin(t * 0.6 + it.phase) * 0.14 * d, it.base.z + Math.cos(t * 0.3 + it.phase) * 0.12 * d);
      m.rotation.z = Math.sin(t * 0.4 + it.phase) * 0.12 * d - 0.05;
      m.rotation.y = 0.35 + Math.sin(t * 0.25 + it.phase) * 0.18 * d;
      (m.material as THREE.MeshBasicMaterial).opacity = a * (0.55 + 0.35 * ((Math.sin(t * 0.8 + it.phase) + 1) / 2));
    });
  });
  return (
    <group>
      {items.map((it, i) => (
        <mesh key={it.w} ref={(m) => { refs.current[i] = m; }} scale={[1.1 * it.scale, 0.275 * it.scale, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={it.tex} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} opacity={0} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- the agreed scope: six glass layers ---------- */
type Slot = "confirmed" | "unclear" | "missing";
// an illustrative mix, roughly how a first analysis looks: some confirmed, some unclear, gaps still missing
const LAYERS: Slot[][] = [
  ["confirmed", "confirmed", "unclear", "missing"],
  ["confirmed", "unclear", "unclear", "missing"],
  ["unclear", "missing", "missing", "confirmed"],
  ["confirmed", "unclear", "missing", "missing"],
  ["confirmed", "confirmed", "unclear", "missing"],
  ["missing", "unclear", "confirmed", "missing"],
];
const SCOPE = { x: 3.05, z: -0.9, yaw: -0.5, y0: 0.55, gap: 0.42 };
function slotWorld(layer: number, k: number, out = new THREE.Vector3()) {
  const lx = (k - 1.5) * 0.36, ly = SCOPE.y0 + layer * SCOPE.gap + 0.06, lz = 0;
  const c = Math.cos(SCOPE.yaw), s = Math.sin(SCOPE.yaw);
  return out.set(SCOPE.x + lx * c + lz * s, ly, SCOPE.z - lx * s + lz * c);
}
const FILLED = LAYERS.flatMap((row, l) => row.map((st, k) => ({ l, k, st }))).filter((x) => x.st !== "missing");

function ScopeLayers({ intro, mobile }: { intro: React.RefObject<number>; mobile: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const plates = useRef<Array<THREE.Group | null>>([]);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1.65, 0.05, 0.62)), []);
  const tileEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.28, 0.05, 0.3)), []);
  useFrame(() => {
    plates.current.forEach((p, l) => {
      if (!p) return;
      const a = ease((intro.current - 1.3 - l * 0.12) / 0.7);
      p.position.y = SCOPE.y0 + l * SCOPE.gap - (1 - a) * 0.5;
      p.scale.setScalar(0.6 + 0.4 * a);
      p.visible = a > 0.01;
    });
  });
  return (
    <group ref={group} position={[SCOPE.x, 0, SCOPE.z]} rotation={[0, SCOPE.yaw, 0]} scale={mobile ? 0.9 : 1}>
      {LAYERS.map((row, l) => (
        <group key={l} ref={(g) => { plates.current[l] = g; }} position={[0, SCOPE.y0 + l * SCOPE.gap, 0]}>
          <mesh>
            <boxGeometry args={[1.65, 0.05, 0.62]} />
            <meshPhysicalMaterial color="#6b4552" roughness={0.15} metalness={0.2} transparent opacity={0.38} clearcoat={1} emissive="#d98f76" emissiveIntensity={0.12} />
          </mesh>
          <lineSegments geometry={edges}>
            <lineBasicMaterial color="#f2b49a" transparent opacity={0.55} />
          </lineSegments>
          {row.map((st, k) =>
            st === "missing" ? (
              <lineSegments key={k} geometry={tileEdges} position={[(k - 1.5) * 0.36, 0.06, 0]} ref={(ls) => { ls?.computeLineDistances(); }}>
                <lineDashedMaterial color="#e07a6c" dashSize={0.04} gapSize={0.03} transparent opacity={0.8} />
              </lineSegments>
            ) : (
              <mesh key={k} position={[(k - 1.5) * 0.36, 0.06, 0]}>
                <boxGeometry args={[0.28, 0.05, 0.3]} />
                <meshStandardMaterial color={COL[st]} emissive={COL[st]} emissiveIntensity={st === "confirmed" ? 0.55 : 0.35} transparent opacity={st === "confirmed" ? 0.95 : 0.6} roughness={0.3} />
              </mesh>
            ),
          )}
        </group>
      ))}
      {/* a spine of light holding the layers together */}
      <mesh position={[-0.86, SCOPE.y0 + 2.5 * SCOPE.gap, 0]}>
        <boxGeometry args={[0.02, SCOPE.gap * 5 + 0.2, 0.02]} />
        <meshBasicMaterial color="#f2b49a" transparent opacity={0.45} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- the flow: fragments through the lens into the scope ---------- */
function Flow({ intro, reduce, mobile }: { intro: React.RefObject<number>; reduce: boolean; mobile: boolean }) {
  const count = mobile ? 34 : 64;
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const data = useMemo(() => {
    const r = (seed: number) => { const x = Math.sin(seed * 999.13) * 43758.5453; return x - Math.floor(x); };
    return Array.from({ length: count }, (_, i) => {
      const slot = FILLED[i % FILLED.length];
      return {
        from: new THREE.Vector3(-3.9 + r(i + 1) * 2.6, 1.0 + r(i + 7) * 2.8, -1.9 + r(i + 13) * 2.1),
        to: slotWorld(slot.l, slot.k),
        st: slot.st as Exclude<Slot, "missing">,
        offset: r(i + 21),
        spin: new THREE.Vector3(r(i + 3) * 6, r(i + 5) * 6, r(i + 9) * 6),
        jitter: new THREE.Vector2(r(i + 11) - 0.5, r(i + 17) - 0.5).multiplyScalar(0.9),
      };
    });
  }, [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame((state) => {
    const m = mesh.current;
    const start = ease((intro.current - 0.9) / 1.2);
    const t = reduce ? 0 : state.clock.elapsedTime;
    data.forEach((d, i) => {
      const p = reduce ? (i / data.length) : (t * 0.075 + d.offset) % 1;
      let s = 1;
      if (p < 0.5) {
        // drift from the cloud into the lens, tumbling
        const q = easeIn(p / 0.5);
        tmp.lerpVectors(d.from, LENS, q);
        tmp.x += d.jitter.x * (1 - q) * 0.6;
        tmp.y += Math.sin(p * 18 + i) * 0.08 * (1 - q) + d.jitter.y * (1 - q) * 0.4;
        dummy.rotation.set(d.spin.x * p * 4, d.spin.y * p * 4, d.spin.z * p * 4);
        col.copy(COL.vague);
        s = 0.75 + 0.25 * (1 - q);
      } else {
        // leave the lens aligned, and settle onto its place in the scope
        const q = ease((p - 0.5) / 0.5);
        tmp.lerpVectors(LENS, d.to, q);
        tmp.y += Math.sin(q * Math.PI) * 0.35;
        dummy.rotation.set(0, SCOPE.yaw * q, 0);
        col.copy(COL.vague).lerp(COL[d.st], Math.min(1, q * 2.2));
        s = q > 0.9 ? 1 - (q - 0.9) * 10 : 1; // merges into its tile
      }
      // pass-through flash at the lens
      const flash = Math.max(0, 1 - Math.abs(p - 0.5) * 12);
      col.lerp(new THREE.Color("#ffe0c4"), flash * 0.8);
      dummy.position.copy(tmp);
      dummy.scale.setScalar(Math.max(0.001, s * start) * (p < 0.5 ? 0.11 : 0.085));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, col);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 0.55, 1.4]} />
      <meshStandardMaterial vertexColors={false} roughness={0.35} metalness={0.1} emissive="#ffffff" emissiveIntensity={0.18} toneMapped={false} />
    </instancedMesh>
  );
}

/** A faint ribbon showing the path: cloud → lens → scope. */
function FlowRibbon({ intro }: { intro: React.RefObject<number> }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null!);
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-3.4, 2.4, -1.2), new THREE.Vector3(-1.6, 2.55, -0.9), LENS.clone(), new THREE.Vector3(1.6, 2.0, -0.6), slotWorld(3, 1)]);
    return new THREE.TubeGeometry(curve, 80, 0.05, 8, false);
  }, []);
  useFrame(() => { mat.current.opacity = 0.16 * ease((intro.current - 0.8) / 1.2); });
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial ref={mat} color="#ffb98f" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  );
}

/* ---------- the Clarity Lens (the engine) ---------- */
function Lens({ intro, onSelect, hovered, setHovered, reduce, active }: { intro: React.RefObject<number>; onSelect: () => void; hovered: boolean; setHovered: (h: boolean) => void; reduce: boolean; active: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const ringA = useRef<THREE.Mesh>(null!);
  const ringB = useRef<THREE.Mesh>(null!);
  const ringC = useRef<THREE.Mesh>(null!);
  const disc = useRef<THREE.MeshPhysicalMaterial>(null!);
  const light = useRef<THREE.PointLight>(null!);
  const glow = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame((state, dt) => {
    const a = ease((intro.current - 0.4) / 1.4);
    const on = hovered || active;
    const g = group.current;
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, (0.55 + 0.45 * a) * (on ? 1.06 : 1), 0.12));
    g.position.y = LENS.y + (reduce ? 0 : Math.sin(state.clock.elapsedTime * 0.7) * 0.05);
    const tx = reduce ? 0 : state.pointer.y * -0.1, ty = reduce ? 0 : 0.35 + state.pointer.x * 0.12;
    g.rotation.x += (tx - g.rotation.x) * 0.05;
    g.rotation.y += (ty - g.rotation.y) * 0.05;
    if (!reduce) {
      ringB.current.rotation.x += dt * (on ? 0.9 : 0.45);
      ringC.current.rotation.y += dt * (on ? 1.1 : 0.55);
      ringA.current.rotation.z += dt * 0.12;
    }
    disc.current.emissiveIntensity = (on ? 0.9 : 0.55) * a + (reduce ? 0 : Math.sin(state.clock.elapsedTime * 1.8) * 0.08);
    glow.current.opacity = (on ? 0.75 : 0.55) * a;
    light.current.intensity = (on ? 30 : 20) * a;
  });
  const handlers = {
    onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onSelect(); },
    onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { setHovered(false); document.body.style.cursor = ""; },
  };
  return (
    <group ref={group} position={LENS.toArray()}>
      <Billboard>
        <mesh scale={5}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial ref={glow} map={glowTexture()} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0} toneMapped={false} />
        </mesh>
      </Billboard>
      {/* the glass of the lens */}
      <mesh {...handlers}>
        <circleGeometry args={[0.98, 64]} />
        <meshPhysicalMaterial ref={disc} color="#f6c8ae" roughness={0.05} metalness={0} clearcoat={1} transparent opacity={0.28} emissive="#ff9e70" emissiveIntensity={0.5} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* outer copper rim with tick marks, like an instrument */}
      <mesh ref={ringA} {...handlers}>
        <torusGeometry args={[1.05, 0.075, 20, 96]} />
        <meshStandardMaterial color="#c98a74" metalness={0.85} roughness={0.22} emissive="#d98f76" emissiveIntensity={0.35} />
      </mesh>
      {Array.from({ length: 24 }, (_, i) => {
        const ang = (i / 24) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(ang) * 1.2, Math.sin(ang) * 1.2, 0]} rotation={[0, 0, ang]}>
            <boxGeometry args={[i % 6 === 0 ? 0.16 : 0.08, 0.02, 0.02]} />
            <meshBasicMaterial color="#f2b49a" transparent opacity={i % 6 === 0 ? 0.9 : 0.45} toneMapped={false} />
          </mesh>
        );
      })}
      {/* gyroscope rings: the engine at work */}
      <mesh ref={ringB}>
        <torusGeometry args={[1.38, 0.012, 8, 128]} />
        <meshBasicMaterial color="#ffc7a6" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh ref={ringC} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[1.55, 0.01, 8, 128]} />
        <meshBasicMaterial color="#d98f76" transparent opacity={0.4} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.16, 24, 24]} />
        <meshBasicMaterial color="#ffe3cc" toneMapped={false} />
      </mesh>
      <pointLight ref={light} color="#ffb07a" intensity={20} distance={10} decay={1.5} />
    </group>
  );
}

/* ---------- the five stages ---------- */
function StageIcon({ i, color }: { i: number; color: string }) {
  const mat = <meshStandardMaterial color={color} metalness={0.5} roughness={0.28} emissive={color} emissiveIntensity={0.25} />;
  switch (i) {
    case 0: // Understand: the client's message
      return (
        <group>
          <RoundedBox args={[0.62, 0.42, 0.08]} radius={0.09} smoothness={4}>{mat}</RoundedBox>
          <mesh position={[-0.16, -0.26, 0]} rotation={[0, 0, 0.6]}><coneGeometry args={[0.07, 0.16, 3]} />{mat}</mesh>
          {[0.08, -0.04].map((y, k) => <mesh key={k} position={[-0.03 * k, y, 0.05]}><boxGeometry args={[k ? 0.3 : 0.4, 0.04, 0.01]} /><meshBasicMaterial color="#3a2430" /></mesh>)}
        </group>
      );
    case 1: // Investigate: a magnifier over the evidence
      return (
        <group rotation={[0, 0, -0.5]}>
          <mesh><torusGeometry args={[0.2, 0.045, 12, 40]} />{mat}</mesh>
          <mesh><circleGeometry args={[0.18, 32]} /><meshBasicMaterial color="#ffd9c2" transparent opacity={0.35} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, -0.36, 0]}><cylinderGeometry args={[0.04, 0.05, 0.3, 12]} />{mat}</mesh>
        </group>
      );
    case 2: // Define: the six dimensions
      return (
        <group position={[0, -0.18, 0]}>
          {[0.32, 0.22, 0.4, 0.16, 0.28, 0.12].map((h, k) => (
            <mesh key={k} position={[(k - 2.5) * 0.1, h / 2, 0]}><boxGeometry args={[0.07, h, 0.07]} />{k % 2 ? mat : <meshStandardMaterial color="#5cc28f" emissive="#5cc28f" emissiveIntensity={0.35} />}</mesh>
          ))}
        </group>
      );
    case 3: // Create: the brief
      return (
        <group rotation={[0, 0, 0.06]}>
          <mesh><boxGeometry args={[0.42, 0.56, 0.03]} /><meshStandardMaterial color="#f6e8dc" roughness={0.6} emissive="#f6e8dc" emissiveIntensity={0.12} /></mesh>
          {[0.16, 0.06, -0.04, -0.14].map((y, k) => <mesh key={k} position={[k === 3 ? -0.06 : 0, y, 0.02]}><boxGeometry args={[k === 3 ? 0.18 : 0.3, 0.03, 0.01]} /><meshBasicMaterial color={k ? "#b9a19a" : "#a94f48"} /></mesh>)}
        </group>
      );
    default: // Confirm: the approval seal
      return (
        <group>
          <mesh><torusGeometry args={[0.24, 0.05, 14, 48]} />{mat}</mesh>
          <mesh position={[-0.06, -0.03, 0]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.05, 0.15, 0.05]} /><meshStandardMaterial color="#5cc28f" emissive="#5cc28f" emissiveIntensity={0.5} /></mesh>
          <mesh position={[0.05, 0.03, 0]} rotation={[0, 0, -Math.PI / 5]}><boxGeometry args={[0.05, 0.27, 0.05]} /><meshStandardMaterial color="#5cc28f" emissive="#5cc28f" emissiveIntensity={0.5} /></mesh>
        </group>
      );
  }
}

function Stage({ i, selected, panelOpen, hovered, setHovered, onSelect, intro, reduce, label }: { i: number; selected: boolean; panelOpen: boolean; hovered: boolean; setHovered: (i: number | null) => void; onSelect: (i: number) => void; intro: React.RefObject<number>; reduce: boolean; label: React.RefObject<Array<HTMLElement | null>> }) {
  const pos = STAGE_POS[i];
  const icon = useRef<THREE.Group>(null!);
  const rim = useRef<THREE.MeshBasicMaterial>(null!);
  const beam = useRef<THREE.MeshBasicMaterial>(null!);
  const root = useRef<THREE.Group>(null!);
  const anchor = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const appear = ease((intro.current - 1.9 - i * 0.18) / 0.7);
    const on = selected || hovered;
    const t = state.clock.elapsedTime;
    root.current.scale.setScalar(Math.max(0.001, appear));
    icon.current.position.y = 0.78 + (reduce ? 0 : Math.sin(t * 1.2 + i) * 0.05) + (on ? 0.08 : 0);
    if (!reduce) icon.current.rotation.y = Math.sin(t * 0.6 + i * 1.3) * 0.5 + (on ? Math.sin(t * 3) * 0.08 : 0);
    icon.current.scale.setScalar(THREE.MathUtils.lerp(icon.current.scale.x, on ? 1.22 : 1, 0.15));
    rim.current.opacity = (selected ? 1 : hovered ? 0.85 : 0.45) * appear;
    beam.current.opacity = THREE.MathUtils.lerp(beam.current.opacity, selected ? 0.22 : hovered ? 0.12 : 0, 0.12);
    // place the DOM label (a real button) on the floor just in front of the plinth
    const el = label.current?.[i];
    if (el) {
      anchor.set(pos.x, 0, pos.z + 0.5);
      anchor.project(state.camera);
      const sx = (anchor.x * 0.5 + 0.5) * state.size.width;
      const sy = (-anchor.y * 0.5 + 0.5) * state.size.height;
      const inFrame = sx > state.size.width * 0.14 && sx < state.size.width - 50 && sy > 30 && sy < state.size.height - 60;
      // while the info panel is open (top right), this stage's own label and any label it would cover are hidden
      const underPanel = panelOpen && (selected || (sx > state.size.width - 380 && sy < 400));
      const show = inFrame && !underPanel;
      el.style.transform = `translate(-50%, 6px) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      el.style.opacity = String(show ? Math.min(1, appear) : 0);
      el.style.pointerEvents = show && appear > 0.5 ? "auto" : "none";
      el.tabIndex = show ? 0 : -1;
    }
  });
  const handlers = {
    onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onSelect(i); },
    onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); setHovered(i); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { setHovered(null); document.body.style.cursor = ""; },
  };
  const color = selected ? "#f2a27e" : "#d98f76";
  return (
    <group ref={root} position={pos.toArray()}>
      {/* plinth */}
      <mesh position={[0, 0.07, 0]} {...handlers}>
        <cylinderGeometry args={[0.46, 0.52, 0.14, 48]} />
        <meshStandardMaterial color="#3b2430" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.4, 0.46, 64]} />
        <meshBasicMaterial ref={rim} color="#f2b49a" transparent opacity={0.45} toneMapped={false} />
      </mesh>
      {/* light rising from the selected stage */}
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.36, 0.44, 2, 32, 1, true]} />
        <meshBasicMaterial ref={beam} color="#ffb98f" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <group ref={icon} position={[0, 0.78, 0]} {...handlers}>
        <StageIcon i={i} color={color} />
        {/* generous invisible hit area */}
        <mesh visible={false}><sphereGeometry args={[0.45, 8, 8]} /></mesh>
      </group>
    </group>
  );
}

/** The workflow path on the floor, linking the five stages. */
function StagePath({ intro }: { intro: React.RefObject<number> }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null!);
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(STAGE_POS.map((p) => new THREE.Vector3(p.x, 0.02, p.z)));
    return new THREE.TubeGeometry(curve, 100, 0.025, 6, false);
  }, []);
  useFrame(() => { mat.current.opacity = 0.6 * ease((intro.current - 1.8) / 1.2); });
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial ref={mat} color="#f2a27e" transparent opacity={0} toneMapped={false} />
    </mesh>
  );
}

/* ---------- camera ---------- */
function Rig({ focus, intro, mobile }: { focus: number | null; intro: React.RefObject<number>; mobile: boolean }) {
  const { camera } = useThree();
  const look = useRef(new THREE.Vector3(0.3, 1.6, 0));
  useFrame((state) => {
    const t = ease(intro.current / 2.8);
    const base = mobile ? new THREE.Vector3(0.4, 3.8, 14.2) : new THREE.Vector3(0.4, 3.5, 12.4);
    const start = mobile ? new THREE.Vector3(-1.5, 5.6, 16) : new THREE.Vector3(-2.2, 5.2, 14.5);
    const f = focus !== null ? STAGE_POS[focus] : null;
    const target = f ? new THREE.Vector3(f.x * 0.55, 2.7, mobile ? 11.5 : 9.4) : base.clone();
    const pos = start.lerp(target, t);
    if (!f && !mobile) { pos.x += state.pointer.x * 0.4; pos.y += state.pointer.y * 0.2; }
    camera.position.lerp(pos, 0.06);
    look.current.lerp(f ? new THREE.Vector3(f.x * 0.75, 1.3, f.z - 1.2) : new THREE.Vector3(0.3, 1.6, 0), 0.06);
    camera.lookAt(look.current);
  });
  return null;
}

function World({ selected, setSelected, crystalOpen, setCrystalOpen, skip, reduce, mobile, hovered, setHovered, labels }: SceneProps) {
  const intro = useRef(reduce || skip ? 99 : 0);
  const [lensHover, setLensHover] = useState(false);
  useEffect(() => { if (skip) intro.current = 99; }, [skip]);
  useFrame((_, dt) => { intro.current += dt; });
  return (
    <>
      <fog attach="fog" args={["#2b1820", 11, 26]} />
      <ambientLight intensity={0.4} color="#ffd9c4" />
      <spotLight position={[4, 9, 6]} angle={0.55} penumbra={0.9} intensity={55} color="#ffd2b0" />
      <spotLight position={[-6, 6, 2]} angle={0.6} penumbra={1} intensity={26} color="#c78c86" />
      <Environment resolution={mobile ? 64 : 128}>
        <Lightformer form="rect" intensity={3} color="#ffd6bd" position={[0, 6, -6]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#d98f76" position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" intensity={2.5} color="#ffb07a" position={[5, 3, 4]} scale={2} />
      </Environment>

      <WordCloud intro={intro} reduce={reduce} mobile={mobile} />
      <FlowRibbon intro={intro} />
      <Flow intro={intro} reduce={reduce} mobile={mobile} />
      <Lens intro={intro} reduce={reduce} hovered={lensHover} setHovered={setLensHover} active={crystalOpen} onSelect={() => { setCrystalOpen(true); setSelected(null); }} />
      <ScopeLayers intro={intro} mobile={mobile} />
      <StagePath intro={intro} />
      {PORTALS.map((_, i) => (
        <Stage key={i} i={i} selected={selected === i} panelOpen={selected !== null || crystalOpen} hovered={hovered === i} setHovered={setHovered} onSelect={(k) => { setSelected(k); setCrystalOpen(false); }} intro={intro} reduce={reduce} label={labels} />
      ))}

      {!reduce ? <Sparkles count={mobile ? 26 : 60} scale={[12, 5, 9]} position={[0, 2.6, -1]} size={2} speed={0.22} color="#ffcfa8" opacity={0.6} /> : null}
      <gridHelper args={[40, 40, "#6b3f48", "#4a2a33"]} position={[0, 0.005, 0]} material-transparent material-opacity={0.35} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[60, 60]} />
        {mobile ? (
          <meshStandardMaterial color="#1e1016" roughness={0.6} metalness={0.4} />
        ) : (
          <MeshReflectorMaterial blur={[260, 80]} resolution={512} mixBlur={1} mixStrength={18} roughness={0.9} depthScale={1.1} minDepthThreshold={0.4} maxDepthThreshold={1.3} color="#1e1016" metalness={0.55} mirror={0.55} />
        )}
      </mesh>
      <Rig focus={selected} intro={intro} mobile={mobile} />
    </>
  );
}

export type SceneProps = {
  selected: number | null;
  setSelected: (i: number | null) => void;
  /** whether the Clarity Lens (engine) panel is open */
  crystalOpen: boolean;
  setCrystalOpen: (o: boolean) => void;
  skip: boolean;
  reduce: boolean;
  mobile: boolean;
  hovered: number | null;
  setHovered: (i: number | null) => void;
  /** DOM label buttons, positioned under the stages every frame */
  labels: React.RefObject<Array<HTMLElement | null>>;
};

/**
 * The canvas spans the whole hero, so the grid floor and glow run behind the headline too. The camera's view
 * is shifted so the model still sits on the right, where it was. Projection (stage labels, pointer picking)
 * goes through the same camera, so they stay lined up.
 */
function ViewShift({ fraction }: { fraction: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useEffect(() => {
    if (fraction) camera.setViewOffset(size.width, size.height, -size.width * fraction, 0, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, fraction]);
  return null;
}

export default function ClarityScene(props: SceneProps & { visible: boolean; onFail: () => void; onReady: () => void }) {
  const { visible, onFail, onReady, ...rest } = props;
  return (
    <Canvas
      dpr={props.mobile ? [1, 1.4] : [1, 1.75]}
      frameloop={visible ? "always" : "never"}
      camera={{ position: [-2.2, 5.2, 14.5], fov: props.mobile ? 50 : 40, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.domElement.setAttribute("aria-hidden", "true");
        onReady(); // the DOM labels and the list below carry the meaning
        gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onFail(); }, { once: true });
      }}
      onPointerMissed={() => { props.setSelected(null); props.setCrystalOpen(false); }}
    >
      <ViewShift fraction={props.mobile ? 0 : 0.18} />
      <World {...rest} />
    </Canvas>
  );
}
