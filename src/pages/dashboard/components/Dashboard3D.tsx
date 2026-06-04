import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface Dashboard3DProps {
  stickId: string | null;
  pitch_calibrated: number | null;
  roll_calibrated: number | null;
}

function getTheme(): "dark" | "light" {
  return (document.documentElement.getAttribute("data-theme") ?? "dark") === "light"
    ? "light"
    : "dark";
}

// ── Axis sign calibration ─────────────────────────────────────────────────────
// rollSign:   +1 = MPU6050 positive roll → RIGHT on screen (correct)
//             -1 = MPU6050 positive roll → LEFT on screen (need flip)
// pitchSign:  +1 = MPU6050 positive pitch → FORWARD tilt (correct)
//             -1 = need flip
interface AxisSign { roll: 1 | -1; pitch: 1 | -1; }

// Persist calibration in sessionStorage so it survives re-renders
function loadAxisSign(): AxisSign {
  try {
    const raw = sessionStorage.getItem("stick3d_axis_sign");
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { roll: -1, pitch: 1 }; // default: negate roll (MPU6050 convention)
}
function saveAxisSign(s: AxisSign) {
  try { sessionStorage.setItem("stick3d_axis_sign", JSON.stringify(s)); } catch { /* ignore */ }
}

export function Dashboard3D({
  stickId: _stickId,
  pitch_calibrated,
  roll_calibrated,
}: Dashboard3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stickGroupRef = useRef<THREE.Group | null>(null);

  const [theme, setTheme] = useState<"dark" | "light">(getTheme());

  // ── Axis sign state ───────────────────────────────────────────────────────
  const [axisSign, setAxisSign] = useState<AxisSign>(loadAxisSign);
  const axisSignRef = useRef<AxisSign>(loadAxisSign());

  // Keep ref in sync
  useEffect(() => {
    axisSignRef.current = axisSign;
    saveAxisSign(axisSign);
  }, [axisSign]);

  // ── Direction menu state ──────────────────────────────────────────────────
  const [menuOpen, setMenuOpen] = useState(false);
  const [dirMsg, setDirMsg] = useState<string | null>(null);

  // ── LERP targets ──────────────────────────────────────────────────────────
  const targetPitchRef = useRef<number>(0);
  const targetRollRef = useRef<number>(0);

  useEffect(() => {
    const { roll: rs, pitch: ps } = axisSignRef.current;
    // Apply sign correction from axis calibration
    targetPitchRef.current = (pitch_calibrated ?? 0) * ps * (Math.PI / 180);
    targetRollRef.current = (roll_calibrated ?? 0) * rs * (Math.PI / 180);
  }, [pitch_calibrated, roll_calibrated]);

  // Also update LERP when axisSign changes (immediate snap to corrected direction)
  useEffect(() => {
    const { roll: rs, pitch: ps } = axisSign;
    targetPitchRef.current = (pitch_calibrated ?? 0) * ps * (Math.PI / 180);
    targetRollRef.current = (roll_calibrated ?? 0) * rs * (Math.PI / 180);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [axisSign]);

  // ── Theme observer ────────────────────────────────────────────────────────
  useEffect(() => {
    const obs = new MutationObserver(() => setTheme(getTheme()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  // ── Close menu on outside click ───────────────────────────────────────────
  useEffect(() => {
    if (!menuOpen) return;
    const h = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("#imu-3d-menu-root")) setMenuOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [menuOpen]);

  // ── Three.js Scene ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mountRef.current) return;
    const isDark = theme === "dark";

    const p = isDark
      ? {
        bg: "#0d1117", grid1: "#4a7fa5", grid2: "#1e3a50",
        shaft: 0xb8d0e8, shaftM: 0.88, shaftR: 0.1,
        tip: 0x5a9fd4, grip: 0x7ab3d4, box: 0x2e4a6a,
        ring: 0x4fc3f7, stripe: 0x1a6fa8,
        arrow: 0x00e5ff, axX: 0xff4d4d, axZ: 0x4dff91
      }
      : {
        bg: "#f5f7f2", grid1: "#f97316", grid2: "#d4e0cc",
        shaft: 0xf97316, shaftM: 0.25, shaftR: 0.5,
        tip: 0x22c55e, grip: 0x16a34a, box: 0xfb923c,
        ring: 0xf97316, stripe: 0x22c55e,
        arrow: 0xff6b00, axX: 0xe11d48, axZ: 0x16a34a
      };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(p.bg);
    const width = mountRef.current.clientWidth;
    const height = 320;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(5.5, 5.5, 7);
    camera.lookAt(0, 1.8, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mountRef.current.appendChild(renderer.domElement);

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, isDark ? 0.55 : 0.78));
    const kl = new THREE.DirectionalLight(isDark ? 0xd0e8ff : 0xfff5e0, isDark ? 1.3 : 1.0);
    kl.position.set(8, 12, 8); kl.castShadow = true; scene.add(kl);
    const fl = new THREE.DirectionalLight(isDark ? 0x4466aa : 0xffe0b2, isDark ? 0.45 : 0.3);
    fl.position.set(-6, 4, -3); scene.add(fl);
    const rl = new THREE.DirectionalLight(isDark ? 0x88ccff : 0x90ee90, isDark ? 0.5 : 0.4);
    rl.position.set(-3, 8, -8); scene.add(rl);

    scene.add(new THREE.GridHelper(12, 24, p.grid1, p.grid2));

    // Sprite label helper
    const mkLabel = (text: string, col: string): THREE.Sprite => {
      const cv = document.createElement("canvas"); cv.width = 64; cv.height = 32;
      const cx = cv.getContext("2d")!;
      cx.font = "bold 22px sans-serif"; cx.fillStyle = col; cx.textAlign = "center";
      cx.fillText(text, 32, 24);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true }));
      sp.scale.set(0.6, 0.3, 1); return sp;
    };

    // Ground axis arrows
    const aLen = 1.5;
    scene.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.02, 0), aLen, p.axX, 0.18, 0.1));
    scene.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.02, 0), aLen, p.axZ, 0.18, 0.1));
    const lx = mkLabel("X", isDark ? "#ff6666" : "#e11d48"); lx.position.set(aLen + 0.3, 0.3, 0); scene.add(lx);
    const lz = mkLabel("Z", isDark ? "#66ff99" : "#16a34a"); lz.position.set(0, 0.3, -(aLen + 0.3)); scene.add(lz);

    // Compass rose
    [{ dir: new THREE.Vector3(0, 0, -1), col: 0xff3333, lbl: "N" }, { dir: new THREE.Vector3(1, 0, 0), col: 0x88aaff, lbl: "E" }]
      .forEach(({ dir, col, lbl }) => {
        scene.add(new THREE.ArrowHelper(dir, new THREE.Vector3(0, 0.01, 0), 2.2, col, 0.22, 0.12));
        const lb = mkLabel(lbl, `#${col.toString(16).padStart(6, "0")}`);
        lb.position.set(dir.x * 2.6, 0.35, dir.z * 2.6); scene.add(lb);
      });

    // ── Stick group ───────────────────────────────────────────────────────
    const g = new THREE.Group();
    scene.add(g); stickGroupRef.current = g;
    const sL = 3.6;

    const mk = (geom: THREE.BufferGeometry, mat: THREE.Material) => new THREE.Mesh(geom, mat);

    const shaftG = new THREE.CylinderGeometry(0.055, 0.055, sL, 24);
    const shaftM = new THREE.MeshStandardMaterial({ color: p.shaft, metalness: p.shaftM, roughness: p.shaftR });
    const shaftMesh = mk(shaftG, shaftM); shaftMesh.position.y = sL / 2; shaftMesh.castShadow = true; g.add(shaftMesh);

    const rG = new THREE.TorusGeometry(0.065, 0.012, 8, 24);
    const rM = new THREE.MeshStandardMaterial({ color: p.ring, metalness: 0.9, roughness: 0.1 });
    [0.6, 1.5, 2.4].forEach(y => { const r = mk(rG, rM); r.position.y = y; r.rotation.x = Math.PI / 2; g.add(r); });

    const tipG = new THREE.CylinderGeometry(0.05, 0.022, 0.45, 16);
    const tipM = new THREE.MeshStandardMaterial({ color: p.tip, metalness: isDark ? 0.2 : 0.1, roughness: isDark ? 0.5 : 0.6 });
    const tipMesh = mk(tipG, tipM); tipMesh.position.y = 0.225; tipMesh.castShadow = true; g.add(tipMesh);

    const grG = new THREE.CylinderGeometry(0.055, 0.05, 0.85, 16);
    const grM = new THREE.MeshStandardMaterial({ color: p.grip, metalness: isDark ? 0.7 : 0.2, roughness: isDark ? 0.3 : 0.55 });
    const grMesh = mk(grG, grM); grMesh.position.y = sL - 0.05; grMesh.rotation.z = Math.PI / 5; grMesh.castShadow = true; g.add(grMesh);

    const cG = new THREE.CylinderGeometry(0.04, 0.04, 0.55, 16);
    const cM = new THREE.MeshStandardMaterial({ color: p.grip, metalness: isDark ? 0.75 : 0.2, roughness: isDark ? 0.25 : 0.5 });
    const cMesh = mk(cG, cM); cMesh.position.set(0.22, sL + 0.28, 0); cMesh.rotation.z = Math.PI / 2; cMesh.castShadow = true; g.add(cMesh);

    const bG = new THREE.BoxGeometry(0.22, 0.28, 0.2);
    const bM = new THREE.MeshStandardMaterial({ color: p.box, roughness: 0.65, metalness: isDark ? 0.15 : 0.05 });
    const bMesh = mk(bG, bM); bMesh.position.set(0.12, sL - 0.45, 0); bMesh.castShadow = true; g.add(bMesh);

    const ledG = new THREE.SphereGeometry(0.022, 8, 8);
    const ledM = new THREE.MeshStandardMaterial({ color: isDark ? 0x00ff88 : 0xff6600, emissive: isDark ? 0x00ff88 : 0xff6600, emissiveIntensity: 1.0, roughness: 0.1 });
    const ledMesh = mk(ledG, ledM); ledMesh.position.set(0.23, sL - 0.38, 0.1); g.add(ledMesh);

    const stG = new THREE.CylinderGeometry(0.058, 0.058, 0.18, 24);
    const stM = new THREE.MeshStandardMaterial({ color: p.stripe, metalness: 0.3, roughness: 0.4 });
    const stMesh = mk(stG, stM); stMesh.position.y = 0.9; g.add(stMesh);

    // Directional arrows on stick (rotate with stick)
    g.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, sL + 0.6, 0), 0.85, p.arrow, 0.28, 0.14));
    g.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0.55, 0), 0.55, isDark ? 0xffd700 : 0xff2200, 0.2, 0.1));

    // Animation loop
    let animId: number; let ledPh = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (stickGroupRef.current) {
        stickGroupRef.current.rotation.x = THREE.MathUtils.lerp(stickGroupRef.current.rotation.x, targetPitchRef.current, 0.1);
        stickGroupRef.current.rotation.z = THREE.MathUtils.lerp(stickGroupRef.current.rotation.z, targetRollRef.current, 0.1);
      }
      ledPh += 0.05; ledM.emissiveIntensity = 0.55 + Math.sin(ledPh) * 0.45;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      camera.aspect = w / height; camera.updateProjectionMatrix(); renderer.setSize(w, height);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      if (mountRef.current && renderer.domElement) mountRef.current.removeChild(renderer.domElement);
      scene.clear();
      [shaftG, tipG, grG, cG, bG, ledG, rG, stG].forEach(x => x.dispose());
      [shaftM, tipM, grM, cM, bM, ledM, rM, stM].forEach(x => x.dispose());
      renderer.dispose();
    };
  }, [theme]);

  // ── Axis direction calibration ────────────────────────────────────────────
  // Logic: When user clicks "Phải" (Right) while stick is physically tilted right:
  //   - If current roll > 0  → positive roll = right → rollSign = -1
  //     (Three.js: negative Z rotation = tilt left when viewed from front-right camera,
  //      so we negate to display right-tilt correctly)
  //   - If current roll <= 0 → positive roll = left → rollSign = +1 (keep as-is, camera corrects it)
  //
  // Simplified: the rendering formula is: rotation.z = roll * rollSign * DEG2RAD
  // When stick tilts right and roll = R:
  //   We want rotation.z to be NEGATIVE (tilt right in our camera setup)
  //   So rollSign = -1 if R > 0, rollSign = +1 if R < 0

  const calibrateRight = () => {
    const r = roll_calibrated ?? 0;
    if (Math.abs(r) < 1) {
      showMsg("⚠️ Nghiêng gậy sang phải nhiều hơn rồi thử lại");
      return;
    }
    // If positive roll = right lean → we need to negate for correct display
    // If negative roll = right lean → keep sign (double-negate = positive)
    const newSign: 1 | -1 = r > 0 ? -1 : 1;
    setAxisSign(prev => ({ ...prev, roll: newSign }));
    showMsg(`✓ Đã ghi nhớ: Roll ${r > 0 ? "dương" : "âm"} = Phải → hiển thị sẽ khớp`);
  };

  const calibrateForward = () => {
    const p2 = pitch_calibrated ?? 0;
    if (Math.abs(p2) < 1) {
      showMsg("⚠️ Nghiêng gậy về phía trước nhiều hơn rồi thử lại");
      return;
    }
    const newSign: 1 | -1 = p2 > 0 ? 1 : -1;
    setAxisSign(prev => ({ ...prev, pitch: newSign }));
    showMsg(`✓ Đã ghi nhớ: Pitch ${p2 > 0 ? "dương" : "âm"} = Trước → hiển thị sẽ khớp`);
  };

  const resetAxisSign = () => {
    const def: AxisSign = { roll: -1, pitch: 1 };
    setAxisSign(def);
    saveAxisSign(def);
    setMenuOpen(false);
    showMsg("🔄 Đã reset trục về mặc định");
  };

  const showMsg = (msg: string) => {
    setDirMsg(msg);
    setMenuOpen(false);
    setTimeout(() => setDirMsg(null), 3000);
  };

  const isDark = theme === "dark";
  const menuBg = isDark ? "rgba(13,17,23,0.96)" : "rgba(255,255,255,0.97)";
  const menuBdr = isDark ? "rgba(74,127,165,0.4)" : "rgba(200,215,230,0.9)";
  const menuTxt = isDark ? "#e5e7eb" : "#1e293b";
  const dimTxt = isDark ? "rgba(148,163,184,0.7)" : "rgba(71,85,105,0.7)";

  return (
    <div className="dash-panel imu-3d-panel" style={{ marginTop: "24px" }}>
      {/* Panel header */}
      <div className="dash-panel-head">
        <div className="dash-panel-title">🕶️ Mô phỏng hướng gậy 3D</div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <div className="dash-badge">Three.js Engine</div>

          {/* ⋯ menu button */}
          <div id="imu-3d-menu-root" style={{ position: "relative" }}>
            <button
              type="button"
              title="Cài đặt hướng trục"
              onClick={() => setMenuOpen(o => !o)}
              style={{
                width: 32, height: 32, borderRadius: "8px",
                border: `1px solid ${menuOpen ? (isDark ? "rgba(74,127,165,0.6)" : "rgba(249,115,22,0.5)") : "var(--border-card)"}`,
                background: menuOpen
                  ? (isDark ? "rgba(74,127,165,0.2)" : "rgba(249,115,22,0.12)")
                  : "var(--bg-pill)",
                color: "var(--text-base)", cursor: "pointer",
                fontSize: "1.2rem", lineHeight: 1,
                display: "flex", alignItems: "center", justifyContent: "center",
                transition: "all 0.15s",
              }}
            >
              ⋯
            </button>

            {/* Dropdown */}
            {menuOpen && (
              <div style={{
                position: "absolute", top: "calc(100% + 8px)", right: 0,
                background: menuBg, border: `1px solid ${menuBdr}`,
                borderRadius: "16px", padding: "12px", zIndex: 200,
                width: 240, boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
                backdropFilter: "blur(16px)",
                display: "flex", flexDirection: "column", gap: "8px",
              }}>
                {/* Title */}
                <div style={{ fontSize: "0.73rem", fontWeight: 700, color: dimTxt, letterSpacing: "0.07em", textTransform: "uppercase", paddingBottom: "6px", borderBottom: `1px solid ${menuBdr}` }}>
                  Ghi nhớ hướng nghiêng
                </div>
                <div style={{ fontSize: "0.72rem", color: dimTxt, lineHeight: 1.5 }}>
                  Nghiêng gậy theo hướng muốn ghi nhớ, rồi nhấn nút tương ứng.
                  <br />Gậy <strong>không thay đổi góc</strong> — chỉ ghi nhớ chiều trục.
                </div>

                {/* Current reading mini display */}
                <div style={{
                  background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
                  borderRadius: "8px", padding: "6px 10px",
                  fontSize: "0.75rem", fontFamily: "monospace", color: dimTxt,
                  border: `1px solid ${menuBdr}`,
                }}>
                  Roll hiện tại: <strong style={{ color: isDark ? "#4fc3f7" : "#f97316" }}>{(roll_calibrated ?? 0).toFixed(1)}°</strong>
                  {"  "}
                  Pitch: <strong style={{ color: isDark ? "#66ff99" : "#16a34a" }}>{(pitch_calibrated ?? 0).toFixed(1)}°</strong>
                </div>

                {/* Button: Phải */}
                <button type="button" onClick={calibrateRight} style={{
                  width: "100%", padding: "10px 14px", border: "none", borderRadius: "10px",
                  background: "linear-gradient(135deg,#1d4ed8,#60a5fa)",
                  color: "#fff", fontWeight: 700, fontSize: "0.85rem",
                  cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: "8px",
                }}>
                  <span style={{ fontSize: "1.1rem" }}>→</span>
                  <div>
                    <div>Đang nghiêng Phải</div>
                    <div style={{ fontSize: "0.72rem", opacity: 0.8, fontWeight: 400 }}>Ghi nhớ trục Roll = Phải</div>
                  </div>
                </button>

                {/* Button: Trước */}
                <button type="button" onClick={calibrateForward} style={{
                  width: "100%", padding: "10px 14px", border: "none", borderRadius: "10px",
                  background: "linear-gradient(135deg,#059669,#34d399)",
                  color: "#fff", fontWeight: 700, fontSize: "0.85rem",
                  cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: "8px",
                }}>
                  <span style={{ fontSize: "1.1rem" }}>↑</span>
                  <div>
                    <div>Đang nghiêng Trước</div>
                    <div style={{ fontSize: "0.72rem", opacity: 0.8, fontWeight: 400 }}>Ghi nhớ trục Pitch = Trước</div>
                  </div>
                </button>

                {/* Button: Reset */}
                <button type="button" onClick={resetAxisSign} style={{
                  width: "100%", padding: "8px 14px",
                  border: `1px solid ${menuBdr}`, borderRadius: "10px",
                  background: "transparent", color: menuTxt,
                  fontSize: "0.82rem", cursor: "pointer",
                  display: "flex", alignItems: "center", gap: "8px",
                  opacity: 0.75,
                }}>
                  <span>🔄</span> Reset về mặc định
                </button>

                {/* Active state indicator */}
                <div style={{ fontSize: "0.7rem", color: dimTxt, paddingTop: "2px", lineHeight: 1.5 }}>
                  Trục hiện tại: Roll×{axisSign.roll} · Pitch×{axisSign.pitch}
                  {(axisSign.roll === -1 && axisSign.pitch === 1) && " (mặc định)"}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="imu-3d-body" style={{ position: "relative" }}>
        {/* Canvas */}
        <div
          ref={mountRef}
          style={{
            width: "100%", height: "320px", borderRadius: "8px", overflow: "hidden",
            border: isDark ? "1px solid rgba(74,127,165,0.4)" : "1px solid rgba(249,115,22,0.3)",
          }}
        />

        {/* Info overlay — top left */}
        <div style={{
          position: "absolute", top: "10px", left: "10px", pointerEvents: "none",
          background: isDark ? "rgba(13,17,23,0.82)" : "rgba(255,255,255,0.88)",
          color: isDark ? "#b0c8e0" : "#431407",
          padding: "8px 12px", borderRadius: "8px", fontSize: "0.79rem", fontWeight: 600,
          border: isDark ? "1px solid rgba(74,127,165,0.35)" : "1px solid rgba(249,115,22,0.3)",
          backdropFilter: "blur(6px)", lineHeight: 1.75,
        }}>
          <div>Pitch: {(pitch_calibrated ?? 0).toFixed(1)}°</div>
          <div>Roll: {(roll_calibrated ?? 0).toFixed(1)}°</div>
          <div style={{ fontSize: "0.68rem", opacity: 0.55, marginTop: "2px" }}>
            Trục: Roll×{axisSign.roll} · Pitch×{axisSign.pitch}
          </div>
        </div>

        {/* Legend overlay — top right */}
        <div style={{
          position: "absolute", top: "10px", right: "10px", pointerEvents: "none",
          background: isDark ? "rgba(13,17,23,0.78)" : "rgba(255,255,255,0.85)",
          border: isDark ? "1px solid rgba(74,127,165,0.3)" : "1px solid rgba(249,115,22,0.3)",
          borderRadius: "8px", padding: "6px 10px", fontSize: "0.7rem", fontWeight: 600,
          backdropFilter: "blur(4px)", lineHeight: 1.9,
          color: isDark ? "#94a3b8" : "#475569",
        }}>
          <div><span style={{ color: isDark ? "#00e5ff" : "#f97316" }}>↑</span> Hướng tay cầm</div>
          <div><span style={{ color: isDark ? "#ffd700" : "#ff2200" }}>↓</span> Hướng đầu gậy</div>
          <div><span style={{ color: "#ff5555" }}>→</span> Trục X (phải)</div>
          <div><span style={{ color: isDark ? "#66ff99" : "#16a34a" }}>↑</span> Trục Z (trước)</div>
        </div>

        {/* Status / feedback message */}
        <div style={{ textAlign: "center", marginTop: "14px", minHeight: "26px", paddingBottom: "10px" }}>
          {dirMsg && (
            <div style={{
              display: "inline-block",
              color: dirMsg.startsWith("⚠️") ? "#fbbf24" : (dirMsg.startsWith("🔄") ? "#94a3b8" : "#3fb950"),
              fontSize: "0.88rem", fontWeight: 600,
              background: isDark ? "rgba(13,17,23,0.6)" : "rgba(255,255,255,0.7)",
              padding: "6px 16px", borderRadius: "20px",
              backdropFilter: "blur(4px)",
            }}>
              {dirMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
