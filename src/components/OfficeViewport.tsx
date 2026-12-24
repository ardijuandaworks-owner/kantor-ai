import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DEFAULT_CAMERA } from '../config/divisions';
import { buildOfficeScene, type InteractiveTargetInfo } from '../three/buildOfficeScene';
import type { CrmBoardStats } from '../types/crm';
import type { MarketingBoardStats } from '../types/marketing';
import type {
  CameraPreset,
  DailySummary,
  DataSourceMode,
  FinanceSummary,
  TimeOfDayPreset,
} from '../types/office';
import { getNowWibParts } from '../utils/format';

export interface OfficeViewportHandle {
  focusCamera: (preset: CameraPreset) => void;
  resetCamera: () => void;
  zoomBy: (factor: number) => void;
}

interface OfficeViewportProps {
  summaries: DailySummary[];
  selectedSummary: DailySummary;
  financeSummary: FinanceSummary;
  marketingStats: MarketingBoardStats;
  crmStats: CrmBoardStats;
  source: DataSourceMode;
  selectedAgentId: string | null;
  timeOfDay: TimeOfDayPreset;
  onSelectTarget: (target: InteractiveTargetInfo) => void;
}

interface HoverTooltipState {
  label: string;
  subtitle: string;
  x: number;
  y: number;
}

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _zoomDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const OfficeViewport = forwardRef<OfficeViewportHandle, OfficeViewportProps>(
  function OfficeViewport(
    {
      summaries,
      selectedSummary,
      financeSummary,
      marketingStats,
      crmStats,
      source,
      selectedAgentId,
      timeOfDay,
      onSelectTarget,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const onSelectRef = useRef(onSelectTarget);
    onSelectRef.current = onSelectTarget;

    const selectedAgentRef = useRef(selectedAgentId);
    selectedAgentRef.current = selectedAgentId;

    const financeRef = useRef(financeSummary);
    financeRef.current = financeSummary;

    const boardUpdateRef = useRef<
      ((
        all: DailySummary[],
        selected: DailySummary,
        finance: FinanceSummary,
        marketing: MarketingBoardStats,
        crm: CrmBoardStats,
        mode: DataSourceMode,
      ) => void) | null
    >(null);
    const lightingUpdateRef = useRef<((preset: TimeOfDayPreset) => void) | null>(null);
    const cameraActionRef = useRef<{
      focus: (preset: CameraPreset) => void;
      reset: () => void;
      zoomBy: (factor: number) => void;
    } | null>(null);

    const [webglLost, setWebglLost] = useState(false);
    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const [tooltip, setTooltip] = useState<HoverTooltipState | null>(null);

    useImperativeHandle(ref, () => ({
      focusCamera: (preset) => cameraActionRef.current?.focus(preset),
      resetCamera: () => cameraActionRef.current?.reset(),
      zoomBy: (factor) => cameraActionRef.current?.zoomBy(factor),
    }));

    // Update dynamic whiteboards, analytics monitor, Finance, Marketing & CRM boards
    useEffect(() => {
      boardUpdateRef.current?.(
        summaries,
        selectedSummary,
        financeSummary,
        marketingStats,
        crmStats,
        source,
      );
    }, [summaries, selectedSummary, financeSummary, marketingStats, crmStats, source]);

    // Update 3D studio lighting preset whenever Pagi/Siang/Sore/Malam changes
    useEffect(() => {
      lightingUpdateRef.current?.(timeOfDay);
    }, [timeOfDay]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const prefersReducedMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      renderer.setSize(width, height);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglLost(true);
      };
      const handleContextRestored = () => {
        setWebglLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#EFEBE3');
      scene.fog = new THREE.Fog('#EFEBE3', 28, 62);

      // Studio environment reflections (RoomEnvironment)
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      // Architectural isometric-style low-FOV perspective camera
      const camera = new THREE.PerspectiveCamera(32, width / height, 0.5, 120);
      camera.position.set(...DEFAULT_CAMERA.position);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...DEFAULT_CAMERA.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.enablePan = true;
      controls.minDistance = 5.5;
      controls.maxDistance = 48;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI / 2 - 0.12;
      controls.update();

      // Studio 3-point lighting rig (warm key, cool hemi fill, soft rim)
      const hemiLight = new THREE.HemisphereLight('#E7F0F7', '#C9B59C', 0.95);
      hemiLight.position.set(0, 20, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#FFF1DC', 1.65);
      keyLight.position.set(16, 20, 14);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 62;
      keyLight.shadow.camera.left = -18;
      keyLight.shadow.camera.right = 24;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#D3E5F2', 0.65);
      rimLight.position.set(-12, 10, -10);
      scene.add(rimLight);

      const LIGHTING_PRESETS: Record<
        TimeOfDayPreset,
        {
          bg: string;
          hemiSky: string;
          hemiGround: string;
          hemiInt: number;
          keyColor: string;
          keyInt: number;
          keyPos: [number, number, number];
          rimColor: string;
          rimInt: number;
          exposure: number;
        }
      > = {
        pagi: {
          bg: '#EDE9E0',
          hemiSky: '#FBEBD2',
          hemiGround: '#C5B6A2',
          hemiInt: 0.92,
          keyColor: '#FFE5BD',
          keyInt: 1.5,
          keyPos: [15, 11, 8],
          rimColor: '#CBE0F2',
          rimInt: 0.6,
          exposure: 1.05,
        },
        siang: {
          bg: '#E8EDF2',
          hemiSky: '#E6F1FA',
          hemiGround: '#C9BFA9',
          hemiInt: 1.0,
          keyColor: '#FFF4E3',
          keyInt: 1.72,
          keyPos: [11, 17, 10],
          rimColor: '#D4E6F5',
          rimInt: 0.68,
          exposure: 1.08,
        },
        sore: {
          bg: '#E6DDD4',
          hemiSky: '#F6D3B3',
          hemiGround: '#9B8A79',
          hemiInt: 0.85,
          keyColor: '#FFC98B',
          keyInt: 1.55,
          keyPos: [-12, 10, 12],
          rimColor: '#B8CDE0',
          rimInt: 0.62,
          exposure: 1.02,
        },
        malam: {
          bg: '#232E3D',
          hemiSky: '#6C84A8',
          hemiGround: '#323842',
          hemiInt: 0.72,
          keyColor: '#DCE8FF',
          keyInt: 0.95,
          keyPos: [8, 15, 11],
          rimColor: '#90B4DF',
          rimInt: 0.75,
          exposure: 0.96,
        },
      };

      const applyLighting = (preset: TimeOfDayPreset) => {
        const cfg = LIGHTING_PRESETS[preset];
        scene.background = new THREE.Color(cfg.bg);
        scene.fog = new THREE.Fog(cfg.bg, 28, 62);
        hemiLight.color.set(cfg.hemiSky);
        hemiLight.groundColor.set(cfg.hemiGround);
        hemiLight.intensity = cfg.hemiInt;
        keyLight.color.set(cfg.keyColor);
        keyLight.intensity = cfg.keyInt;
        keyLight.position.set(...cfg.keyPos);
        rimLight.color.set(cfg.rimColor);
        rimLight.intensity = cfg.rimInt;
        renderer.toneMappingExposure = cfg.exposure;
      };
      applyLighting(timeOfDay);
      lightingUpdateRef.current = applyLighting;

      // Subtle architectural backdrop floor plane fading into fog
      const groundFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 120),
        new THREE.MeshStandardMaterial({
          color: '#EAE5DC',
          roughness: 0.96,
          metalness: 0,
        }),
      );
      groundFloor.rotation.x = -Math.PI / 2;
      groundFloor.position.y = -0.37;
      groundFloor.receiveShadow = true;
      scene.add(groundFloor);

      // Build modular 3D office
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const office = buildOfficeScene(maxAniso);
      scene.add(office.group);

      // Initial canvas textures
      office.updateBoards(
        summaries,
        selectedSummary,
        financeSummary,
        marketingStats,
        crmStats,
        source,
      );
      boardUpdateRef.current = office.updateBoards;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Camera transition state
      let transitioning = false;
      const startTransition = (preset: CameraPreset) => {
        _camGoalPos.set(...preset.position);
        _camGoalTarget.set(...preset.target);
        if (prefersReducedMotion || isSoftwareGl) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          controls.update();
          transitioning = false;
          requestImmediateDraw();
          return;
        }
        transitioning = true;
      };

      const cancelTransition = () => {
        transitioning = false;
      };
      controls.addEventListener('start', cancelTransition);

      cameraActionRef.current = {
        focus: (preset) => startTransition(preset),
        reset: () => startTransition(DEFAULT_CAMERA),
        zoomBy: (factor) => {
          cancelTransition();
          _zoomDir.subVectors(camera.position, controls.target);
          const nextDist = THREE.MathUtils.clamp(
            _zoomDir.length() * factor,
            controls.minDistance,
            controls.maxDistance,
          );
          _zoomDir.setLength(nextDist);
          camera.position.copy(controls.target).add(_zoomDir);
          controls.update();
          requestImmediateDraw();
        },
      };

      // Raycasting & hover state
      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointerNdc = new THREE.Vector2();
      let hoveredId: string | null = null;
      let pointerDownX = 0;
      let pointerDownY = 0;
      let lastHoverCheck = 0;

      const updateHighlightState = (activeHoverId: string | null) => {
        office.highlightMeshes.forEach((meshes, key) => {
          const isAgentSelected =
            selectedAgentRef.current && key === `agent-${selectedAgentRef.current}`;
          const isActive = key === activeHoverId || isAgentSelected;
          for (const mesh of meshes) {
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (key.startsWith('agent-')) {
              mat.opacity = isActive ? (key === activeHoverId ? 0.65 : 0.42) : 0;
            } else if (key === 'division-finance') {
              mat.color.set(isActive ? '#06B6D4' : '#0E7490');
              mat.emissive.set(isActive ? '#0E7490' : '#000000');
            } else if (key === 'division-marketing') {
              mat.color.set(isActive ? '#F97316' : '#C2410C');
              mat.emissive.set(isActive ? '#C2410C' : '#000000');
            } else if (key === 'division-crm') {
              mat.color.set(isActive ? '#14B8A6' : '#0F766E');
              mat.emissive.set(isActive ? '#0F766E' : '#000000');
            }
          }
        });
      };

      const updatePointerNdc = (event: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (event: PointerEvent) => {
        pointerDownX = event.clientX;
        pointerDownY = event.clientY;
      };

      const onPointerUp = (event: PointerEvent) => {
        const dist = Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY);
        if (dist > 6) return; // Ignore orbit drag releases
        updatePointerNdc(event);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(office.clickables, false);
        if (hits.length > 0) {
          const info = hits[0].object.userData.interactive as InteractiveTargetInfo | undefined;
          if (info) {
            onSelectRef.current(info);
          }
        }
      };

      const onPointerMove = (event: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 50) return;
        lastHoverCheck = now;

        updatePointerNdc(event);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(office.clickables, false);

        if (hits.length > 0) {
          const info = hits[0].object.userData.interactive as InteractiveTargetInfo | undefined;
          if (info) {
            hoveredId = info.id;
            renderer.domElement.style.cursor = 'pointer';
            _projVec.copy(info.anchorWorld).project(camera);
            const rect = renderer.domElement.getBoundingClientRect();
            const sx = ((_projVec.x + 1) / 2) * rect.width;
            const sy = ((-_projVec.y + 1) / 2) * rect.height;
            const f = financeRef.current;
            const hoverSubtitle =
              info.agentId === 'ardi'
                ? `${info.subtitle} · Kas bersih Rp ${f.netCash.toLocaleString('id-ID')}`
                : info.agentId === 'mila'
                  ? `${info.subtitle} · ${f.expenseRatioToOmzetPct}%${f.isAlarmActive ? ' (ALARM > 35%)' : ''}`
                  : info.subtitle;
            setTooltip({
              label: info.label,
              subtitle: hoverSubtitle,
              x: THREE.MathUtils.clamp(sx, 80, rect.width - 80),
              y: THREE.MathUtils.clamp(sy, 56, rect.height - 80),
            });
            updateHighlightState(hoveredId);
            return;
          }
        }

        if (hoveredId !== null) {
          hoveredId = null;
          renderer.domElement.style.cursor = 'grab';
          setTooltip(null);
          updateHighlightState(null);
        }
      };

      const onPointerLeave = () => {
        hoveredId = null;
        renderer.domElement.style.cursor = 'grab';
        setTooltip(null);
        updateHighlightState(null);
      };

      renderer.domElement.style.cursor = 'grab';
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerleave', onPointerLeave);

      // Update live WIB clock hands
      const syncClockHands = () => {
        const wib = getNowWibParts();
        const secAngle = -(wib.seconds / 60) * Math.PI * 2;
        const minAngle = -((wib.minutes + wib.seconds / 60) / 60) * Math.PI * 2;
        const hourAngle = -(((wib.hours % 12) + wib.minutes / 60) / 12) * Math.PI * 2;
        office.clockHands.second.rotation.z = secAngle;
        office.clockHands.minute.rotation.z = minAngle;
        office.clockHands.hour.rotation.z = hourAngle;
      };
      syncClockHands();

      // Animation loop with software WebGL pacing via afterDraw
      let disposed = false;
      let frameId = 0;
      let timerId = 0;
      let lastTime = performance.now();

      function afterDraw(cb: () => void) {
        if (disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          timerId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 6);
      }

      const requestImmediateDraw = () => {
        if (disposed) return;
        updateHighlightState(hoveredId);
        renderer.render(scene, camera);
      };

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        const elapsed = now / 1000;

        // Smooth camera damping transition
        if (transitioning) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 6, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 6, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 6, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 6, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 6, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 6, dt);
          if (
            camera.position.distanceTo(_camGoalPos) < 0.04 &&
            controls.target.distanceTo(_camGoalTarget) < 0.04
          ) {
            camera.position.copy(_camGoalPos);
            controls.target.copy(_camGoalTarget);
            transitioning = false;
          }
        }

        // Gentle alive motion for AI avatars
        if (!prefersReducedMotion) {
          for (const rig of office.avatarRigs) {
            rig.torsoGroup.position.y = rig.baseY + Math.sin(elapsed * 2.0 + rig.phase) * 0.014;
            rig.headGroup.rotation.y = Math.sin(elapsed * 0.85 + rig.phase) * 0.08;
            rig.headGroup.rotation.x = Math.sin(elapsed * 1.3 + rig.phase) * 0.03;
          }
        }

        syncClockHands();
        updateHighlightState(hoveredId);
        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      const onResize = () => {
        if (!container || disposed) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestImmediateDraw();
      };

      const resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(container);
      window.addEventListener('resize', onResize);

      // Kick off first draw
      if (isSoftwareGl) {
        renderer.render(scene, camera);
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(timerId);
        resizeObserver.disconnect();
        window.removeEventListener('resize', onResize);
        controls.removeEventListener('start', cancelTransition);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        office.dispose();
        envTexture.dispose();
        renderer.dispose();
        boardUpdateRef.current = null;
        lightingUpdateRef.current = null;
        cameraActionRef.current = null;
      };
    }, []);

    if (webglUnavailable) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#EFEBE3] p-6">
          <div className="max-w-md rounded-xl border border-[#D8D1C5] bg-white p-6 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-[#1D2421]">
              Tampilan 3D Tidak Tersedia
            </h2>
            <p className="mt-2 text-sm text-[#52605A]">
              Perangkat ini tidak mendukung WebGL. Gunakan tombol{' '}
              <strong>Buka Divisi Operasional</strong> untuk tetap memantau omzet dan laporan harian.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="relative h-full w-full overflow-hidden bg-[#EFEBE3]">
        <div ref={mountRef} className="h-full w-full" aria-label="Kantor 3D Isometrik Ayyagroup" />

        {webglLost && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#EFEBE3]/90 p-6">
            <div className="rounded-xl border border-[#D8D1C5] bg-white px-5 py-4 text-sm text-[#1D2421] shadow-sm">
              Memulihkan tampilan grafis 3D…
            </div>
          </div>
        )}

        {tooltip && (
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-lg border border-[#D8D1C5] bg-[#FFFFFF]/95 px-3 py-1.5 shadow-sm"
            style={{ left: tooltip.x, top: tooltip.y - 10 }}
          >
            <div className="whitespace-nowrap text-xs font-semibold text-[#1D2421]">
              {tooltip.label}
            </div>
            <div className="whitespace-nowrap text-[11px] text-[#52605A]">
              {tooltip.subtitle}
            </div>
          </div>
        )}
      </div>
    );
  },
);
