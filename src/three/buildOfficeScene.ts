import * as THREE from 'three';
import {
  ACTIVE_DIVISION,
  CRM_DIVISION,
  FINANCE_DIVISION,
  MARKETING_DIVISION,
} from '../config/divisions';
import type { CrmBoardStats } from '../types/crm';
import type { MarketingBoardStats } from '../types/marketing';
import type { AgentConfig, DailySummary, DataSourceMode, FinanceSummary } from '../types/office';
import {
  createAgentMonitorTexture,
  createBrandPlaqueTexture,
  createClockDialTexture,
  createContactShadowTexture,
  createNameplateTexture,
  createOakFloorTexture,
  createStandingSignTexture,
  drawAnalyticsMonitorCanvas,
  drawCrmBoardCanvas,
  drawFinanceBoardCanvas,
  drawMarketingBoardCanvas,
  drawWhiteboardCanvas,
} from './proceduralTextures';

export interface InteractiveTargetInfo {
  id: string;
  kind: 'division' | 'agent' | 'desk' | 'expansion';
  divisionId: string;
  agentId?: string;
  label: string;
  subtitle: string;
  anchorWorld: THREE.Vector3;
}

export interface OfficeSceneHandle {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  highlightMeshes: Map<string, THREE.Mesh[]>;
  avatarRigs: Array<{
    agentId: string;
    torsoGroup: THREE.Group;
    headGroup: THREE.Group;
    baseY: number;
    phase: number;
  }>;
  clockHands: {
    hour: THREE.Object3D;
    minute: THREE.Object3D;
    second: THREE.Object3D;
  };
  financeAnchors: Array<{
    agentId: string;
    worldPos: THREE.Vector3;
  }>;
  updateBoards: (
    summaries: DailySummary[],
    selectedSummary: DailySummary,
    finance: FinanceSummary,
    marketing: MarketingBoardStats,
    crm: CrmBoardStats,
    source: DataSourceMode,
  ) => void;
  dispose: () => void;
}

function createHitbox(
  width: number,
  height: number,
  depth: number,
  position: [number, number, number],
  info: InteractiveTargetInfo,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...position);
  mesh.userData.interactive = info;
  mesh.layers.set(1);
  return mesh;
}

function buildPottedPlant(scale = 1, seed = 0): THREE.Group {
  const plant = new THREE.Group();

  // Saucer
  const saucerMat = new THREE.MeshStandardMaterial({
    color: '#D8D1C4',
    roughness: 0.72,
    metalness: 0.04,
  });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.05, 18), saucerMat);
  saucer.position.y = 0.025;
  saucer.receiveShadow = true;
  saucer.castShadow = true;
  plant.add(saucer);

  // Ceramic ribbed planter
  const potPoints = [
    new THREE.Vector2(0, 0.04),
    new THREE.Vector2(0.24, 0.04),
    new THREE.Vector2(0.32, 0.32),
    new THREE.Vector2(0.34, 0.52),
    new THREE.Vector2(0.29, 0.54),
    new THREE.Vector2(0.26, 0.46),
  ];
  const potGeo = new THREE.LatheGeometry(potPoints, 20);
  const potMat = new THREE.MeshStandardMaterial({
    color: '#E6E0D4',
    roughness: 0.58,
    metalness: 0.05,
  });
  const pot = new THREE.Mesh(potGeo, potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  plant.add(pot);

  // Soil disc
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.25, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: '#4A3B2D', roughness: 0.96, metalness: 0 }),
  );
  soil.position.y = 0.46;
  plant.add(soil);

  // Leaf shape (broad tropical leaf)
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.14, 0.08, 0.22, 0.28, 0, 0.52);
  leafShape.bezierCurveTo(-0.22, 0.28, -0.14, 0.08, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  leafGeo.center();
  leafGeo.translate(0, 0.22, 0);

  const leafColors = ['#2E6147', '#3B7556', '#26533C', '#458362'];
  const stemMat = new THREE.MeshStandardMaterial({ color: '#2F553D', roughness: 0.85, metalness: 0 });

  const leafCount = 9;
  for (let i = 0; i < leafCount; i += 1) {
    const angle = (i / leafCount) * Math.PI * 2 + seed * 0.7;
    const tilt = 0.42 + (i % 3) * 0.22;
    const stemLen = 0.34 + (i % 3) * 0.16;

    const branch = new THREE.Group();
    branch.position.y = 0.48;
    branch.rotation.y = angle;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, stemLen, 6), stemMat);
    stem.position.y = stemLen * 0.5;
    stem.rotation.x = tilt * 0.5;
    stem.position.z = Math.sin(tilt * 0.5) * stemLen * 0.4;
    stem.castShadow = true;
    branch.add(stem);

    const leafMat = new THREE.MeshStandardMaterial({
      color: leafColors[(i + seed) % leafColors.length],
      roughness: 0.56 + (i % 2) * 0.12,
      metalness: 0.02,
    });
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(0, Math.cos(tilt * 0.5) * stemLen + 0.02, Math.sin(tilt * 0.5) * stemLen * 0.9);
    leaf.rotation.x = 0.75 + (i % 2) * 0.32;
    const ls = 0.72 + (i % 3) * 0.18;
    leaf.scale.set(ls, ls * 1.08, ls);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    branch.add(leaf);

    plant.add(branch);
  }

  plant.scale.setScalar(scale);
  return plant;
}

function buildWorkstationAndAgent(
  agent: AgentConfig,
  divisionId: string,
  maxAnisotropy: number,
  contactShadowTex: THREE.CanvasTexture,
): {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  highlightTargets: THREE.Mesh[];
  rig: {
    agentId: string;
    torsoGroup: THREE.Group;
    headGroup: THREE.Group;
    baseY: number;
    phase: number;
  };
} {
  const root = new THREE.Group();
  root.position.set(...agent.deskPosition);
  root.rotation.y = agent.deskRotationY;

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#D5B895',
    roughness: 0.52,
    metalness: 0.04,
  });
  const woodEdgeMat = new THREE.MeshStandardMaterial({
    color: '#B5936B',
    roughness: 0.62,
    metalness: 0.04,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#2A312E',
    roughness: 0.42,
    metalness: 0.65,
  });
  const aluminumMat = new THREE.MeshStandardMaterial({
    color: '#C7CDD0',
    roughness: 0.25,
    metalness: 0.85,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    color: '#3B4541',
    roughness: 0.88,
    metalness: 0.02,
  });

  // Soft floor contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.2),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.015, 0.15);
  root.add(shadowPlane);

  // Subtle floor accent ring under workstation (used for subtle hover feedback)
  const accentRingMat = new THREE.MeshStandardMaterial({
    color: agent.accentColor,
    roughness: 0.6,
    metalness: 0.1,
    transparent: true,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const accentRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.08, 36), accentRingMat);
  accentRing.rotation.x = -Math.PI / 2;
  accentRing.position.set(0, 0.022, 0.18);
  root.add(accentRing);

  // === DESK (composite 10+ parts) ===
  const deskGroup = new THREE.Group();
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.065, 0.88), woodMat);
  deskTop.position.set(0, 0.74, -0.05);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  // Modesty panel
  const modesty = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 0.03), woodEdgeMat);
  modesty.position.set(0, 0.56, -0.44);
  modesty.castShadow = true;
  deskGroup.add(modesty);

  // Steel A-frame/T-legs
  const legPositions: Array<[number, number]> = [
    [-0.78, -0.05],
    [0.78, -0.05],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.71, 0.05), frameMat);
    leg.position.set(lx, 0.355, lz);
    leg.castShadow = true;
    deskGroup.add(leg);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.66), frameMat);
    foot.position.set(lx, 0.018, lz);
    foot.castShadow = true;
    deskGroup.add(foot);
  }
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.04), frameMat);
  crossbar.position.set(0, 0.26, -0.32);
  deskGroup.add(crossbar);

  // Desktop monitor + stand
  const monitorBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.16), aluminumMat);
  monitorBase.position.set(-0.08, 0.783, -0.3);
  deskGroup.add(monitorBase);

  const monitorStem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.03), aluminumMat);
  monitorStem.position.set(-0.08, 0.91, -0.34);
  monitorStem.rotation.x = 0.08;
  deskGroup.add(monitorStem);

  const monitorBezel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.035), frameMat);
  monitorBezel.position.set(-0.08, 1.07, -0.31);
  monitorBezel.castShadow = true;
  deskGroup.add(monitorBezel);

  const screenTex = createAgentMonitorTexture(agent.screenTheme, maxAnisotropy);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: '#FFFFFF',
    emissiveMap: screenTex,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.05,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.39), screenMat);
  screen.position.set(-0.08, 1.07, -0.291);
  deskGroup.add(screen);

  // Keyboard & mouse
  const kbPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.008, 0.24),
    new THREE.MeshStandardMaterial({ color: '#454C49', roughness: 0.92, metalness: 0 }),
  );
  kbPad.position.set(-0.08, 0.777, 0.11);
  deskGroup.add(kbPad);

  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.018, 0.12),
    new THREE.MeshStandardMaterial({ color: '#2E3432', roughness: 0.55, metalness: 0.15 }),
  );
  keyboard.position.set(-0.14, 0.788, 0.11);
  deskGroup.add(keyboard);

  const mouse = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.02, 0.09),
    new THREE.MeshStandardMaterial({ color: '#E2E4E1', roughness: 0.4, metalness: 0.08 }),
  );
  mouse.position.set(0.16, 0.786, 0.12);
  deskGroup.add(mouse);

  // Ceramic mug
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.038, 0.085, 14),
    new THREE.MeshStandardMaterial({ color: '#F3EFE6', roughness: 0.45, metalness: 0.05 }),
  );
  mug.position.set(0.62, 0.815, -0.02);
  mug.castShadow = true;
  deskGroup.add(mug);

  // Notebook / binder stack
  const notebook = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.024, 0.31),
    new THREE.MeshStandardMaterial({ color: agent.accentColor, roughness: 0.72, metalness: 0.04 }),
  );
  notebook.position.set(-0.62, 0.785, 0.05);
  notebook.rotation.y = 0.12;
  deskGroup.add(notebook);

  // Desk nameplate facing front (toward camera)
  const plateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.025), frameMat);
  plateFrame.position.set(0.54, 0.84, 0.31);
  plateFrame.rotation.x = -0.22;
  deskGroup.add(plateFrame);

  const plateTex = createNameplateTexture(agent.name, agent.role, agent.accentColor, maxAnisotropy);
  const plateFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.43, 0.118),
    new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.55, metalness: 0.04 }),
  );
  plateFace.position.set(0.54, 0.843, 0.326);
  plateFace.rotation.x = -0.22;
  deskGroup.add(plateFace);

  root.add(deskGroup);

  // === ERGONOMIC CHAIR (composite) ===
  const chair = new THREE.Group();
  chair.position.set(-0.08, 0, 0.56);

  // 5-star base
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.3), frameMat);
    spoke.position.set(Math.sin(a) * 0.15, 0.055, Math.cos(a) * 0.15);
    spoke.rotation.y = a;
    chair.add(spoke);

    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 10), frameMat);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(Math.sin(a) * 0.28, 0.026, Math.cos(a) * 0.28);
    chair.add(caster);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.36, 12), aluminumMat);
  piston.position.y = 0.24;
  chair.add(piston);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.44), fabricMat);
  seat.position.y = 0.44;
  seat.castShadow = true;
  seat.receiveShadow = true;
  chair.add(seat);

  const backSupport = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.04), frameMat);
  backSupport.position.set(0, 0.62, 0.22);
  chair.add(backSupport);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.065), fabricMat);
  backrest.position.set(0, 0.78, 0.2);
  backrest.rotation.x = 0.08;
  backrest.castShadow = true;
  chair.add(backrest);

  root.add(chair);

  // === AVATAR KARYAWAN AI (composite stylized architectural figure) ===
  const avatar = new THREE.Group();
  avatar.position.set(-0.08, 0, 0.52);

  const skinMat = new THREE.MeshStandardMaterial({
    color: agent.skinTone,
    roughness: 0.62,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: agent.shirtColor,
    roughness: 0.78,
    metalness: 0.03,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#2B3035',
    roughness: 0.85,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: agent.hairColor,
    roughness: 0.72,
    metalness: 0.05,
  });

  // Seated legs & shoes
  const legGeo = new THREE.CylinderGeometry(0.072, 0.062, 0.36, 12);
  for (const sx of [-0.1, 0.1]) {
    const thigh = new THREE.Mesh(legGeo, pantsMat);
    thigh.rotation.x = Math.PI / 2;
    thigh.position.set(sx, 0.51, -0.14);
    avatar.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.34, 12), pantsMat);
    shin.position.set(sx, 0.32, -0.3);
    avatar.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.055, 0.16), frameMat);
    shoe.position.set(sx, 0.14, -0.35);
    avatar.add(shoe);
  }

  // Animated torso group
  const torsoGroup = new THREE.Group();
  const baseY = 0.54;
  torsoGroup.position.set(0, baseY, 0);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.44, 14), shirtMat);
  torso.position.y = 0.22;
  torso.scale.set(1.12, 1, 0.74);
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Subtle collar detail
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.022, 8, 16),
    new THREE.MeshStandardMaterial({ color: '#F5F2EB', roughness: 0.7, metalness: 0 }),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.43, -0.01);
  torsoGroup.add(collar);

  // Shoulders & forearms reaching toward desk keyboard
  for (const sx of [-0.21, 0.21]) {
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.24, 10), shirtMat);
    upperArm.position.set(sx, 0.31, -0.04);
    upperArm.rotation.x = 0.52;
    upperArm.rotation.z = sx < 0 ? 0.12 : -0.12;
    upperArm.castShadow = true;
    torsoGroup.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.24, 10), skinMat);
    forearm.position.set(sx * 0.78, 0.26, -0.22);
    forearm.rotation.x = Math.PI / 2 - 0.18;
    forearm.castShadow = true;
    torsoGroup.add(forearm);
  }

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, -0.02);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.09, 10), skinMat);
  neck.position.y = -0.08;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 16), skinMat);
  head.scale.set(0.96, 1.06, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Hair cap
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairTop.position.set(0, 0.015, 0.015);
  hairTop.rotation.x = 0.25;
  hairTop.castShadow = true;
  headGroup.add(hairTop);

  // Distinct role accessories
  if (agent.id === 'raka') {
    // Minimal glasses frames
    const glassFrameMat = new THREE.MeshStandardMaterial({ color: '#1F2933', roughness: 0.3, metalness: 0.7 });
    for (const gx of [-0.048, 0.048]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 16), glassFrameMat);
      rim.position.set(gx, 0.01, -0.132);
      headGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.007, 0.007), glassFrameMat);
    bridge.position.set(0, 0.012, -0.132);
    headGroup.add(bridge);
  } else if (agent.id === 'dina') {
    // Longer back hair bob
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.11), hairMat);
    hairBack.position.set(0, -0.04, 0.09);
    headGroup.add(hairBack);
  } else if (agent.id === 'sinta') {
    // Sleek Telegram reporting headset
    const bandMat = new THREE.MeshStandardMaterial({ color: '#27302E', roughness: 0.3, metalness: 0.75 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.01, 6, 18, Math.PI), bandMat);
    band.rotation.z = 0;
    band.position.y = 0.02;
    headGroup.add(band);

    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 12), bandMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(-0.155, -0.005, -0.01);
    headGroup.add(earCup);

    const micBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 6), bandMat);
    micBoom.position.set(-0.115, -0.035, -0.085);
    micBoom.rotation.x = Math.PI / 2.2;
    micBoom.rotation.z = -0.55;
    headGroup.add(micBoom);
  } else if (agent.id === 'ardi') {
    // Sleek silver glasses for cashflow analyst
    const glassFrameMat = new THREE.MeshStandardMaterial({ color: '#0E7490', roughness: 0.25, metalness: 0.8 });
    for (const gx of [-0.048, 0.048]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0055, 6, 16), glassFrameMat);
      rim.position.set(gx, 0.01, -0.132);
      headGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), glassFrameMat);
    bridge.position.set(0, 0.012, -0.132);
    headGroup.add(bridge);
  } else if (agent.id === 'mila') {
    // Longer hair & subtle alert pin
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.11), hairMat);
    hairBack.position.set(0, -0.05, 0.09);
    headGroup.add(hairBack);

    const sideBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.158, 0.011, 6, 18, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#BE123C', roughness: 0.35, metalness: 0.4 }),
    );
    sideBand.position.y = 0.03;
    headGroup.add(sideBand);
  } else if (agent.id === 'nadia') {
    // Warm creative scarf & stylish hair bob
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.12), hairMat);
    hairBack.position.set(0, -0.05, 0.09);
    headGroup.add(hairBack);

    const glassesMat = new THREE.MeshStandardMaterial({ color: '#C2410C', roughness: 0.3, metalness: 0.65 });
    for (const gx of [-0.048, 0.048]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0055, 6, 16), glassesMat);
      rim.position.set(gx, 0.01, -0.132);
      headGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), glassesMat);
    bridge.position.set(0, 0.012, -0.132);
    headGroup.add(bridge);
  } else if (agent.id === 'reno') {
    // Subtle studio headphones for video editor
    const hpMat = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.35, metalness: 0.65 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.012, 6, 18, Math.PI), hpMat);
    band.position.y = 0.025;
    headGroup.add(band);
    for (const side of [-0.155, 0.155]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.028, 12), hpMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side, -0.002, -0.01);
      headGroup.add(cup);
    }
  } else if (agent.id === 'tari') {
    // Sleek CS WhatsApp headset + longer hair bob
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.11), hairMat);
    hairBack.position.set(0, -0.045, 0.09);
    headGroup.add(hairBack);

    const bandMat = new THREE.MeshStandardMaterial({ color: '#0F766E', roughness: 0.3, metalness: 0.65 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.011, 6, 18, Math.PI), bandMat);
    band.position.y = 0.024;
    headGroup.add(band);

    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.026, 12), bandMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(0.155, -0.005, -0.01);
    headGroup.add(earCup);

    const micBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 6), frameMat);
    micBoom.position.set(0.115, -0.035, -0.085);
    micBoom.rotation.x = Math.PI / 2.2;
    micBoom.rotation.z = 0.55;
    headGroup.add(micBoom);
  } else if (agent.id === 'budi') {
    // Clean rectangular slate glasses for catalog & stock guardian
    const glassesMat = new THREE.MeshStandardMaterial({ color: '#1E3A5F', roughness: 0.28, metalness: 0.72 });
    for (const gx of [-0.048, 0.048]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0055, 6, 16), glassesMat);
      rim.position.set(gx, 0.01, -0.132);
      headGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), glassesMat);
    bridge.position.set(0, 0.012, -0.132);
    headGroup.add(bridge);
  }

  // Simple eyes facing desk (-Z)
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1A1E1C', roughness: 0.35, metalness: 0 });
  for (const ex of [-0.046, 0.046]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eyeMat);
    eye.position.set(ex, 0.01, -0.13);
    headGroup.add(eye);
  }

  torsoGroup.add(headGroup);
  avatar.add(torsoGroup);
  root.add(avatar);

  // Invisible click hitbox covering desk + avatar
  const worldAnchor = new THREE.Vector3(
    agent.deskPosition[0],
    1.85,
    agent.deskPosition[2],
  );
  const hitbox = createHitbox(1.9, 1.75, 1.65, [0, 0.88, 0.15], {
    id: `agent-${agent.id}`,
    kind: 'agent',
    divisionId,
    agentId: agent.id,
    label: agent.name,
    subtitle: agent.role,
    anchorWorld: worldAnchor,
  });
  root.add(hitbox);

  const phaseMap: Record<string, number> = {
    raka: 0,
    dina: 2.1,
    sinta: 4.2,
    ardi: 1.3,
    mila: 3.4,
    nadia: 0.8,
    reno: 2.7,
    tari: 1.7,
    budi: 3.9,
  };
  const phaseOffset = phaseMap[agent.id] ?? 0;

  return {
    group: root,
    clickables: [hitbox],
    highlightTargets: [accentRing],
    rig: {
      agentId: agent.id,
      torsoGroup,
      headGroup,
      baseY,
      phase: phaseOffset,
    },
  };
}

export function buildOfficeScene(maxAnisotropy: number): OfficeSceneHandle {
  const group = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const highlightMeshes = new Map<string, THREE.Mesh[]>();
  const avatarRigs: OfficeSceneHandle['avatarRigs'] = [];

  const contactShadowTex = createContactShadowTexture();
  const oakTex = createOakFloorTexture(maxAnisotropy);
  const brandPlaqueTex = createBrandPlaqueTexture(maxAnisotropy);
  const clockDialTex = createClockDialTexture(maxAnisotropy);

  // Materials
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#3D3A34',
    roughness: 0.78,
    metalness: 0.12,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#F4F0E8',
    roughness: 0.9,
    metalness: 0.02,
  });
  const wallCapMat = new THREE.MeshStandardMaterial({
    color: '#DFD9CE',
    roughness: 0.82,
    metalness: 0.03,
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: '#C7BDAE',
    roughness: 0.65,
    metalness: 0.08,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#2B322F',
    roughness: 0.35,
    metalness: 0.72,
  });
  const slatWoodMat = new THREE.MeshStandardMaterial({
    color: '#B8926A',
    roughness: 0.62,
    metalness: 0.04,
  });

  // === ARCHITECTURAL BASE PLINTH (spans Operasional + Finance + Marketing + CRM) ===
  const totalWidth = 28.2;
  const totalDepth = 7.6;
  const centerX = 6.75;
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(totalWidth, 0.36, totalDepth),
    plinthMat,
  );
  plinth.position.set(centerX, -0.18, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  // === MAIN FLOOR: DIVISI OPERASIONAL ===
  const opBounds = ACTIVE_DIVISION.bounds;
  const opFloor = new THREE.Mesh(
    new THREE.BoxGeometry(opBounds.width, 0.04, opBounds.depth),
    new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.62, metalness: 0.04 }),
  );
  opFloor.position.set(opBounds.x, -0.01, opBounds.z);
  opFloor.receiveShadow = true;
  group.add(opFloor);

  // Soft woven area rug beneath the 3 desks (offset +0.022 on Y to prevent Z-fighting)
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(7.7, 0.022, 2.95),
    new THREE.MeshStandardMaterial({
      color: '#D8D4C9',
      roughness: 0.96,
      metalness: 0,
    }),
  );
  rug.position.set(-2.6, 0.015, 0.02);
  rug.receiveShadow = true;
  group.add(rug);

  // Floor zone divider strip (brass/charcoal inlay)
  const dividerInlay = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.03, opBounds.depth),
    new THREE.MeshStandardMaterial({ color: '#0F5C4D', roughness: 0.45, metalness: 0.35 }),
  );
  dividerInlay.position.set(2.15, 0.01, 0);
  group.add(dividerInlay);

  // Division Operasional floor click hitbox
  const opHitbox = createHitbox(
    opBounds.width - 0.3,
    0.25,
    opBounds.depth - 0.3,
    [opBounds.x, 0.12, opBounds.z],
    {
      id: 'division-operasional',
      kind: 'division',
      divisionId: ACTIVE_DIVISION.id,
      label: ACTIVE_DIVISION.name,
      subtitle: 'Klik untuk membuka panel kerja',
      anchorWorld: new THREE.Vector3(opBounds.x, 2.2, opBounds.z),
    },
  );
  group.add(opHitbox);
  clickables.push(opHitbox);

  // Standing division floor sign at front-left corner
  const opSignGroup = new THREE.Group();
  opSignGroup.position.set(-5.85, 0, 2.95);
  const opSignBase = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.24), frameMat);
  opSignBase.position.y = 0.03;
  opSignGroup.add(opSignBase);
  const opSignBoard = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.5, 0.04), frameMat);
  opSignBoard.position.y = 0.3;
  opSignBoard.castShadow = true;
  opSignGroup.add(opSignBoard);
  const opSignTex = createStandingSignTexture('Divisi Operasional', 'Raka · Dina · Sinta', maxAnisotropy, '#0F5C4D');
  const opSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.46),
    new THREE.MeshStandardMaterial({ map: opSignTex, roughness: 0.55, metalness: 0.02 }),
  );
  opSignFace.position.set(0, 0.3, 0.022);
  opSignGroup.add(opSignFace);
  group.add(opSignGroup);

  // === BACK & LEFT CUTAWAY WALLS ===
  const wallHeight = 3.6;
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(totalWidth, wallHeight, 0.24),
    wallMat,
  );
  backWall.position.set(centerX, wallHeight / 2, -totalDepth / 2 + 0.12);
  backWall.receiveShadow = true;
  backWall.castShadow = true;
  group.add(backWall);

  const backCap = new THREE.Mesh(
    new THREE.BoxGeometry(totalWidth + 0.04, 0.08, 0.28),
    wallCapMat,
  );
  backCap.position.set(centerX, wallHeight + 0.04, -totalDepth / 2 + 0.12);
  group.add(backCap);

  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, wallHeight, totalDepth),
    wallMat,
  );
  leftWall.position.set(centerX - totalWidth / 2 + 0.12, wallHeight / 2, 0);
  leftWall.receiveShadow = true;
  leftWall.castShadow = true;
  group.add(leftWall);

  const leftCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.08, totalDepth + 0.04),
    wallCapMat,
  );
  leftCap.position.set(centerX - totalWidth / 2 + 0.12, wallHeight + 0.04, 0);
  group.add(leftCap);

  // Baseboards
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(totalWidth - 0.24, 0.14, 0.05), baseboardMat);
  backBase.position.set(centerX + 0.12, 0.07, -totalDepth / 2 + 0.26);
  group.add(backBase);

  const leftBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, totalDepth - 0.24), baseboardMat);
  leftBase.position.set(centerX - totalWidth / 2 + 0.26, 0.07, 0.12);
  group.add(leftBase);

  // Acoustic timber slats on far left corner of back wall
  for (let i = 0; i < 8; i += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.9, 0.04), slatWoodMat);
    slat.position.set(-6.8 + i * 0.16, 1.62, -3.55);
    slat.castShadow = true;
    group.add(slat);
  }

  // Sunlit architectural window on left wall
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-7.03, 1.95, 0.2);
  const winGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.05),
    new THREE.MeshBasicMaterial({ color: '#DCEEF5' }),
  );
  winGlass.rotation.y = Math.PI / 2;
  windowGroup.add(winGlass);
  // Subtle frame & mullions
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 3.55), frameMat);
  topBar.position.y = 1.04;
  windowGroup.add(topBar);
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 3.6), frameMat);
  botBar.position.y = -1.04;
  windowGroup.add(botBar);
  for (const wz of [-1.72, -0.58, 0.58, 1.72]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.06), frameMat);
    mullion.position.z = wz;
    windowGroup.add(mullion);
  }
  const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 3.5), frameMat);
  midBar.position.y = 0.05;
  windowGroup.add(midBar);
  group.add(windowGroup);

  // Small credenza / filing cabinet under left window
  const credenza = new THREE.Group();
  credenza.position.set(-6.68, 0, 1.55);
  const credBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.72, 1.95),
    new THREE.MeshStandardMaterial({ color: '#E3DCD0', roughness: 0.68, metalness: 0.04 }),
  );
  credBody.position.y = 0.36;
  credBody.castShadow = true;
  credBody.receiveShadow = true;
  credenza.add(credBody);
  const credTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.05, 2.02),
    slatWoodMat,
  );
  credTop.position.y = 0.74;
  credTop.castShadow = true;
  credenza.add(credTop);
  // Colorful neat binders on top
  const binderColors = ['#0F5C4D', '#254363', '#B45309', '#5A6661'];
  binderColors.forEach((col, i) => {
    const binder = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.28, 0.085),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.72, metalness: 0.03 }),
    );
    binder.position.set(-0.04, 0.905, -0.58 + i * 0.11);
    binder.castShadow = true;
    credenza.add(binder);
  });
  group.add(credenza);

  // === AYYAGROUP WALL PLAQUE ===
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.44, 0.05),
    new THREE.MeshStandardMaterial({ map: brandPlaqueTex, roughness: 0.42, metalness: 0.18 }),
  );
  plaque.position.set(-2.6, 3.08, -3.53);
  plaque.castShadow = true;
  group.add(plaque);

  // === PAPAN TULIS RINGKASAN OMZET (DYNAMIC CANVAS) ===
  const whiteboardCanvas = document.createElement('canvas');
  whiteboardCanvas.width = 768;
  whiteboardCanvas.height = 460;
  const whiteboardTex = new THREE.CanvasTexture(whiteboardCanvas);
  whiteboardTex.colorSpace = THREE.SRGBColorSpace;
  whiteboardTex.anisotropy = Math.max(1, maxAnisotropy);

  const wbGroup = new THREE.Group();
  wbGroup.position.set(-3.95, 1.88, -3.52);

  const wbFrame = new THREE.Mesh(new THREE.BoxGeometry(2.78, 1.68, 0.06), new THREE.MeshStandardMaterial({ color: '#AEB6B3', roughness: 0.3, metalness: 0.72 }));
  wbFrame.castShadow = true;
  wbGroup.add(wbFrame);

  const wbSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(2.64, 1.54),
    new THREE.MeshStandardMaterial({ map: whiteboardTex, roughness: 0.36, metalness: 0.02 }),
  );
  wbSurface.position.z = 0.033;
  wbGroup.add(wbSurface);

  // Marker tray & markers
  const tray = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.12), frameMat);
  tray.position.set(0, -0.84, 0.07);
  wbGroup.add(tray);

  const marker1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#0F5C4D', roughness: 0.5 }));
  marker1.rotation.z = Math.PI / 2;
  marker1.position.set(-0.5, -0.805, 0.08);
  wbGroup.add(marker1);

  const marker2 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.5 }));
  marker2.rotation.z = Math.PI / 2;
  marker2.position.set(-0.28, -0.805, 0.08);
  wbGroup.add(marker2);

  group.add(wbGroup);

  const wbHitbox = createHitbox(2.78, 1.68, 0.35, [-3.95, 1.88, -3.4], {
    id: 'board-omzet',
    kind: 'division',
    divisionId: ACTIVE_DIVISION.id,
    label: 'Papan Ringkasan Omzet',
    subtitle: 'Klik untuk membuka detail keuangan',
    anchorWorld: new THREE.Vector3(-3.95, 2.85, -3.4),
  });
  group.add(wbHitbox);
  clickables.push(wbHitbox);

  // === MONITOR ANALITIK (WALL-MOUNTED, DYNAMIC CANVAS) ===
  const monitorCanvas = document.createElement('canvas');
  monitorCanvas.width = 720;
  monitorCanvas.height = 440;
  const monitorTex = new THREE.CanvasTexture(monitorCanvas);
  monitorTex.colorSpace = THREE.SRGBColorSpace;
  monitorTex.anisotropy = Math.max(1, maxAnisotropy);

  const monGroup = new THREE.Group();
  monGroup.position.set(-0.65, 1.92, -3.5);

  const monBezel = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.48, 0.09), frameMat);
  monBezel.castShadow = true;
  monGroup.add(monBezel);

  const monScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.22, 1.32),
    new THREE.MeshStandardMaterial({
      map: monitorTex,
      emissive: '#FFFFFF',
      emissiveMap: monitorTex,
      emissiveIntensity: 0.38,
      roughness: 0.2,
      metalness: 0.05,
    }),
  );
  monScreen.position.z = 0.048;
  monGroup.add(monScreen);

  group.add(monGroup);

  const monHitbox = createHitbox(2.38, 1.48, 0.35, [-0.65, 1.92, -3.4], {
    id: 'monitor-analitik',
    kind: 'division',
    divisionId: ACTIVE_DIVISION.id,
    label: 'Monitor Analitik Omzet',
    subtitle: 'Tren 14–16 Desember 2026',
    anchorWorld: new THREE.Vector3(-0.65, 2.85, -3.4),
  });
  group.add(monHitbox);
  clickables.push(monHitbox);

  // === JAM DINDING (LIVE WIB ANALOG CLOCK) ===
  const clockGroup = new THREE.Group();
  clockGroup.position.set(1.22, 2.52, -3.51);

  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.07, 32),
    new THREE.MeshStandardMaterial({ color: '#2E3633', roughness: 0.28, metalness: 0.78 }),
  );
  clockRim.rotation.x = Math.PI / 2;
  clockRim.castShadow = true;
  clockGroup.add(clockRim);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.375, 32),
    new THREE.MeshStandardMaterial({ map: clockDialTex, roughness: 0.45, metalness: 0.02 }),
  );
  clockFace.position.z = 0.038;
  clockGroup.add(clockFace);

  const hourHandPivot = new THREE.Group();
  hourHandPivot.position.z = 0.048;
  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.19, 0.012),
    new THREE.MeshStandardMaterial({ color: '#1D2421', roughness: 0.4, metalness: 0.2 }),
  );
  hourHand.position.y = 0.075;
  hourHandPivot.add(hourHand);
  clockGroup.add(hourHandPivot);

  const minHandPivot = new THREE.Group();
  minHandPivot.position.z = 0.056;
  const minHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.27, 0.01),
    new THREE.MeshStandardMaterial({ color: '#1D2421', roughness: 0.4, metalness: 0.2 }),
  );
  minHand.position.y = 0.11;
  minHandPivot.add(minHand);
  clockGroup.add(minHandPivot);

  const secHandPivot = new THREE.Group();
  secHandPivot.position.z = 0.064;
  const secHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.29, 0.008),
    new THREE.MeshStandardMaterial({ color: '#0F5C4D', roughness: 0.4, metalness: 0.2 }),
  );
  secHand.position.y = 0.115;
  secHandPivot.add(secHand);
  clockGroup.add(secHandPivot);

  const pin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.03, 12),
    new THREE.MeshStandardMaterial({ color: '#C9A96E', roughness: 0.25, metalness: 0.85 }),
  );
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.066;
  clockGroup.add(pin);

  group.add(clockGroup);

  // === 3 WORKSTATIONS & AVATARS (RAKA, DINA, SINTA) ===
  for (const agent of ACTIVE_DIVISION.agents) {
    const built = buildWorkstationAndAgent(agent, ACTIVE_DIVISION.id, maxAnisotropy, contactShadowTex);
    group.add(built.group);
    clickables.push(...built.clickables);
    highlightMeshes.set(`agent-${agent.id}`, built.highlightTargets);
    avatarRigs.push(built.rig);
  }

  // === POTTED PLANTS ===
  const plant1 = buildPottedPlant(1.08, 1);
  plant1.position.set(-6.45, 0, -2.75);
  group.add(plant1);

  const plant2 = buildPottedPlant(0.95, 2);
  plant2.position.set(1.52, 0, -2.85);
  group.add(plant2);

  const plant3 = buildPottedPlant(0.84, 3);
  plant3.position.set(1.55, 0, 2.85);
  group.add(plant3);

  // === RUANG DIVISI FINANCE DI SISI KANAN ===
  const finBounds = FINANCE_DIVISION.bounds;
  const finFloorMat = new THREE.MeshStandardMaterial({
    color: '#DDE6EC',
    roughness: 0.68,
    metalness: 0.05,
  });
  const finFloor = new THREE.Mesh(
    new THREE.BoxGeometry(finBounds.width, 0.04, finBounds.depth),
    finFloorMat,
  );
  finFloor.position.set(finBounds.x, -0.01, finBounds.z);
  finFloor.receiveShadow = true;
  group.add(finFloor);

  // Subtle woven cool-slate area rug under Finance desks
  const finRug = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 0.022, 2.95),
    new THREE.MeshStandardMaterial({
      color: '#C7D3DC',
      roughness: 0.94,
      metalness: 0,
    }),
  );
  finRug.position.set(finBounds.x - 0.05, 0.015, 0.02);
  finRug.receiveShadow = true;
  group.add(finRug);

  // Teal accent inlay along Finance front edge
  const finInlay = new THREE.Mesh(
    new THREE.BoxGeometry(finBounds.width, 0.03, 0.12),
    new THREE.MeshStandardMaterial({ color: '#0E7490', roughness: 0.42, metalness: 0.3 }),
  );
  finInlay.position.set(finBounds.x, 0.01, finBounds.depth / 2 - 0.06);
  group.add(finInlay);

  // Translucent architectural glass partition separating Operasional & Finance
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#CFE4EC',
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const partGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.55, 4.4), glassMat);
  partGlass.position.set(2.15, 0.82, -1.25);
  group.add(partGlass);

  for (const pz of [-3.45, 0.95]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.64, 0.08), frameMat);
    post.position.set(2.15, 0.82, pz);
    group.add(post);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 4.48), frameMat);
  rail.position.set(2.15, 1.64, -1.25);
  group.add(rail);

  // Finance Division floor click hitbox
  const finHitbox = createHitbox(
    finBounds.width - 0.25,
    0.26,
    finBounds.depth - 0.25,
    [finBounds.x, 0.12, finBounds.z],
    {
      id: 'division-finance',
      kind: 'division',
      divisionId: FINANCE_DIVISION.id,
      label: FINANCE_DIVISION.name,
      subtitle: 'Ardi & Mila · Klik untuk membuka panel Finance',
      anchorWorld: new THREE.Vector3(finBounds.x, 2.2, finBounds.z),
    },
  );
  group.add(finHitbox);
  clickables.push(finHitbox);

  // Standing division floor sign at front-right corner
  const finSignGroup = new THREE.Group();
  finSignGroup.position.set(6.95, 0, 2.95);
  const finSignBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.24), frameMat);
  finSignBase.position.y = 0.03;
  finSignGroup.add(finSignBase);
  const finSignBoard = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.5, 0.04), frameMat);
  finSignBoard.position.y = 0.3;
  finSignBoard.castShadow = true;
  finSignGroup.add(finSignBoard);
  const finSignTex = createStandingSignTexture('Divisi Finance', 'Ardi · Mila', maxAnisotropy, '#0E7490');
  const finSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.46),
    new THREE.MeshStandardMaterial({ map: finSignTex, roughness: 0.55, metalness: 0.02 }),
  );
  finSignFace.position.set(0, 0.3, 0.022);
  finSignGroup.add(finSignFace);
  group.add(finSignGroup);

  // Decorative subtle corner plant in Finance room
  const finPlant = buildPottedPlant(0.88, 4);
  finPlant.position.set(7.65, 0, -2.85);
  group.add(finPlant);

  // Small compact Finance cabinet along back-left near glass divider
  const finCab = new THREE.Group();
  finCab.position.set(2.75, 0, -3.15);
  const finCabBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.78, 0.5),
    new THREE.MeshStandardMaterial({ color: '#CBD7DF', roughness: 0.62, metalness: 0.08 }),
  );
  finCabBody.position.y = 0.39;
  finCabBody.castShadow = true;
  finCabBody.receiveShadow = true;
  finCab.add(finCabBody);
  const finCabTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.05, 0.54), frameMat);
  finCabTop.position.y = 0.8;
  finCab.add(finCabTop);
  group.add(finCab);

  // === PAPAN KONTROL FINANCE & ALARM BIAYA (WALL-MOUNTED DYNAMIC CANVAS) ===
  const finBoardCanvas = document.createElement('canvas');
  finBoardCanvas.width = 768;
  finBoardCanvas.height = 460;
  const finBoardTex = new THREE.CanvasTexture(finBoardCanvas);
  finBoardTex.colorSpace = THREE.SRGBColorSpace;
  finBoardTex.anisotropy = Math.max(1, maxAnisotropy);

  const finBoardGroup = new THREE.Group();
  finBoardGroup.position.set(5.32, 1.98, -3.51);

  const finBoardFrameMat = new THREE.MeshStandardMaterial({
    color: '#2B3A42',
    roughness: 0.35,
    metalness: 0.65,
  });
  const finBoardBezel = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.28, 0.08), finBoardFrameMat);
  finBoardBezel.castShadow = true;
  finBoardGroup.add(finBoardBezel);

  const finBoardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.66, 2.1),
    new THREE.MeshStandardMaterial({
      map: finBoardTex,
      emissive: '#FFFFFF',
      emissiveMap: finBoardTex,
      emissiveIntensity: 0.38,
      roughness: 0.22,
      metalness: 0.05,
    }),
  );
  finBoardScreen.position.z = 0.044;
  finBoardGroup.add(finBoardScreen);

  // Physical alarm beacon atop Finance board (glows red clearly when > 35%)
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#10B981',
    emissive: '#059669',
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.15,
  });
  const beaconLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 18), beaconMat);
  beaconLamp.position.set(1.55, 1.24, 0.02);
  finBoardGroup.add(beaconLamp);

  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 18), frameMat);
  beaconBase.position.set(1.55, 1.15, 0.02);
  finBoardGroup.add(beaconBase);

  group.add(finBoardGroup);

  const finBoardHitbox = createHitbox(3.85, 2.28, 0.4, [5.32, 1.98, -3.4], {
    id: 'board-finance',
    kind: 'division',
    divisionId: FINANCE_DIVISION.id,
    label: 'Papan Finance & Alarm Biaya',
    subtitle: 'Klik untuk membuka detail arus kas & pengeluaran',
    anchorWorld: new THREE.Vector3(5.32, 3.15, -3.4),
  });
  group.add(finBoardHitbox);
  clickables.push(finBoardHitbox);

  // === 2 WORKSTATIONS & AVATARS (ARDI & MILA) ===
  const financeAnchors: OfficeSceneHandle['financeAnchors'] = [];
  for (const agent of FINANCE_DIVISION.agents) {
    const built = buildWorkstationAndAgent(agent, FINANCE_DIVISION.id, maxAnisotropy, contactShadowTex);
    group.add(built.group);
    clickables.push(...built.clickables);
    highlightMeshes.set(`agent-${agent.id}`, built.highlightTargets);
    avatarRigs.push(built.rig);
    financeAnchors.push({
      agentId: agent.id,
      worldPos: new THREE.Vector3(agent.deskPosition[0], 2.28, agent.deskPosition[2] - 0.1),
    });
  }

  // Mila desk alarm beacon lamp (turns bright red if expense ratio > 35%)
  const milaBeaconMat = new THREE.MeshStandardMaterial({
    color: '#10B981',
    emissive: '#059669',
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.2,
  });
  const milaBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.11, 16), milaBeaconMat);
  milaBeacon.position.set(7.15, 0.84, -0.58);
  group.add(milaBeacon);

  highlightMeshes.set('division-finance', [finInlay]);

  // === RUANG DIVISI MARKETING (AI SOSMED) DI SEBELAH KANAN FINANCE ===
  const mktBounds = MARKETING_DIVISION.bounds;
  const mktFloor = new THREE.Mesh(
    new THREE.BoxGeometry(mktBounds.width, 0.04, mktBounds.depth),
    new THREE.MeshStandardMaterial({
      color: '#EAE2DA',
      roughness: 0.66,
      metalness: 0.04,
    }),
  );
  mktFloor.position.set(mktBounds.x, -0.01, mktBounds.z);
  mktFloor.receiveShadow = true;
  group.add(mktFloor);

  // Warm terracotta-cream studio rug
  const mktRug = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 0.022, 2.95),
    new THREE.MeshStandardMaterial({
      color: '#DCCFC3',
      roughness: 0.94,
      metalness: 0,
    }),
  );
  mktRug.position.set(mktBounds.x - 0.05, 0.015, 0.02);
  mktRug.receiveShadow = true;
  group.add(mktRug);

  // Terracotta accent inlay along Marketing front edge
  const mktInlay = new THREE.Mesh(
    new THREE.BoxGeometry(mktBounds.width, 0.03, 0.12),
    new THREE.MeshStandardMaterial({ color: '#C2410C', roughness: 0.42, metalness: 0.25 }),
  );
  mktInlay.position.set(mktBounds.x, 0.01, mktBounds.depth / 2 - 0.06);
  group.add(mktInlay);

  // Glass divider between Finance & Marketing
  const mktGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#F5E1D5',
    roughness: 0.12,
    metalness: 0.06,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const mktPartGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.55, 4.4), mktGlassMat);
  mktPartGlass.position.set(8.35, 0.82, -1.25);
  group.add(mktPartGlass);
  for (const pz of [-3.45, 0.95]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.64, 0.08), frameMat);
    post.position.set(8.35, 0.82, pz);
    group.add(post);
  }
  const mktRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 4.48), frameMat);
  mktRail.position.set(8.35, 1.64, -1.25);
  group.add(mktRail);

  // Marketing floor click hitbox
  const mktHitbox = createHitbox(
    mktBounds.width - 0.25,
    0.26,
    mktBounds.depth - 0.25,
    [mktBounds.x, 0.12, mktBounds.z],
    {
      id: 'division-marketing',
      kind: 'division',
      divisionId: MARKETING_DIVISION.id,
      label: MARKETING_DIVISION.name,
      subtitle: 'Nadia & Reno · Klik untuk membuka studio AI Sosmed',
      anchorWorld: new THREE.Vector3(mktBounds.x, 2.2, mktBounds.z),
    },
  );
  group.add(mktHitbox);
  clickables.push(mktHitbox);

  // Standing sign
  const mktSignGroup = new THREE.Group();
  mktSignGroup.position.set(13.15, 0, 2.95);
  const mktSignBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.24), frameMat);
  mktSignBase.position.y = 0.03;
  mktSignGroup.add(mktSignBase);
  const mktSignBoard = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.5, 0.04), frameMat);
  mktSignBoard.position.y = 0.3;
  mktSignBoard.castShadow = true;
  mktSignGroup.add(mktSignBoard);
  const mktSignTex = createStandingSignTexture('Divisi Marketing', 'Nadia · Reno', maxAnisotropy, '#C2410C');
  const mktSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.46),
    new THREE.MeshStandardMaterial({ map: mktSignTex, roughness: 0.55, metalness: 0.02 }),
  );
  mktSignFace.position.set(0, 0.3, 0.022);
  mktSignGroup.add(mktSignFace);
  group.add(mktSignGroup);

  // Miniature Studio Ring Light & Tripod prop beside Reno's desk
  const ringGroup = new THREE.Group();
  ringGroup.position.set(13.95, 0, -1.65);
  const tripodPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.028, 1.55, 10),
    frameMat,
  );
  tripodPole.position.y = 0.78;
  tripodPole.castShadow = true;
  ringGroup.add(tripodPole);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.52, 8), frameMat);
    leg.position.set(Math.sin(a) * 0.16, 0.2, Math.cos(a) * 0.16);
    leg.rotation.z = -Math.sin(a) * 0.52;
    leg.rotation.x = Math.cos(a) * 0.52;
    ringGroup.add(leg);
  }
  const ringLight = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.032, 12, 28),
    new THREE.MeshStandardMaterial({
      color: '#FFFBEB',
      emissive: '#FED7AA',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );
  ringLight.position.y = 1.72;
  ringLight.rotation.y = -0.35;
  ringGroup.add(ringLight);
  group.add(ringGroup);

  // Corner potted plant in Marketing room
  const mktPlant = buildPottedPlant(0.84, 5);
  mktPlant.position.set(9.1, 0, -2.85);
  group.add(mktPlant);

  // === PAPAN STUDIO KONTEN AI (WALL-MOUNTED DYNAMIC CANVAS) ===
  const mktBoardCanvas = document.createElement('canvas');
  mktBoardCanvas.width = 768;
  mktBoardCanvas.height = 460;
  const mktBoardTex = new THREE.CanvasTexture(mktBoardCanvas);
  mktBoardTex.colorSpace = THREE.SRGBColorSpace;
  mktBoardTex.anisotropy = Math.max(1, maxAnisotropy);

  const mktBoardGroup = new THREE.Group();
  mktBoardGroup.position.set(11.45, 1.98, -3.51);
  const mktBoardBezel = new THREE.Mesh(
    new THREE.BoxGeometry(3.85, 2.28, 0.08),
    new THREE.MeshStandardMaterial({ color: '#3B2821', roughness: 0.35, metalness: 0.6 }),
  );
  mktBoardBezel.castShadow = true;
  mktBoardGroup.add(mktBoardBezel);
  const mktBoardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.66, 2.1),
    new THREE.MeshStandardMaterial({
      map: mktBoardTex,
      emissive: '#FFFFFF',
      emissiveMap: mktBoardTex,
      emissiveIntensity: 0.38,
      roughness: 0.22,
      metalness: 0.05,
    }),
  );
  mktBoardScreen.position.z = 0.044;
  mktBoardGroup.add(mktBoardScreen);
  group.add(mktBoardGroup);

  const mktBoardHitbox = createHitbox(3.85, 2.28, 0.4, [11.45, 1.98, -3.4], {
    id: 'board-marketing',
    kind: 'division',
    divisionId: MARKETING_DIVISION.id,
    label: 'Papan Studio Marketing AI',
    subtitle: 'Klik untuk membuka Divisi Marketing (AI Sosmed)',
    anchorWorld: new THREE.Vector3(11.45, 3.15, -3.4),
  });
  group.add(mktBoardHitbox);
  clickables.push(mktBoardHitbox);

  // === 2 WORKSTATIONS & AVATARS (NADIA & RENO) ===
  for (const agent of MARKETING_DIVISION.agents) {
    const built = buildWorkstationAndAgent(agent, MARKETING_DIVISION.id, maxAnisotropy, contactShadowTex);
    group.add(built.group);
    clickables.push(...built.clickables);
    highlightMeshes.set(`agent-${agent.id}`, built.highlightTargets);
    avatarRigs.push(built.rig);
  }

  highlightMeshes.set('division-marketing', [mktInlay]);

  // === RUANG DIVISI CRM (WHATSAPP & 3 PENGAMAN) DI SEBELAH KANAN MARKETING ===
  const crmBounds = CRM_DIVISION.bounds;
  const crmFloor = new THREE.Mesh(
    new THREE.BoxGeometry(crmBounds.width, 0.04, crmBounds.depth),
    new THREE.MeshStandardMaterial({
      color: '#DCEBE9',
      roughness: 0.66,
      metalness: 0.04,
    }),
  );
  crmFloor.position.set(crmBounds.x, -0.01, crmBounds.z);
  crmFloor.receiveShadow = true;
  group.add(crmFloor);

  // Calm jade-teal woven rug
  const crmRug = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 0.022, 2.95),
    new THREE.MeshStandardMaterial({
      color: '#C2DAD6',
      roughness: 0.94,
      metalness: 0,
    }),
  );
  crmRug.position.set(crmBounds.x - 0.05, 0.015, 0.02);
  crmRug.receiveShadow = true;
  group.add(crmRug);

  // Deep teal accent inlay along CRM front edge
  const crmInlay = new THREE.Mesh(
    new THREE.BoxGeometry(crmBounds.width, 0.03, 0.12),
    new THREE.MeshStandardMaterial({ color: '#0F766E', roughness: 0.42, metalness: 0.28 }),
  );
  crmInlay.position.set(crmBounds.x, 0.01, crmBounds.depth / 2 - 0.06);
  group.add(crmInlay);

  // Translucent glass divider between Marketing & CRM
  const crmGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#CCFBF1',
    roughness: 0.12,
    metalness: 0.06,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const crmPartGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.55, 4.4), crmGlassMat);
  crmPartGlass.position.set(14.55, 0.82, -1.25);
  group.add(crmPartGlass);
  for (const pz of [-3.45, 0.95]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.64, 0.08), frameMat);
    post.position.set(14.55, 0.82, pz);
    group.add(post);
  }
  const crmRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 4.48), frameMat);
  crmRail.position.set(14.55, 1.64, -1.25);
  group.add(crmRail);

  // CRM Division floor click hitbox
  const crmHitbox = createHitbox(
    crmBounds.width - 0.25,
    0.26,
    crmBounds.depth - 0.25,
    [crmBounds.x, 0.12, crmBounds.z],
    {
      id: 'division-crm',
      kind: 'division',
      divisionId: CRM_DIVISION.id,
      label: CRM_DIVISION.name,
      subtitle: 'Tari & Budi · 3 Pengaman WA aktif',
      anchorWorld: new THREE.Vector3(crmBounds.x, 2.2, crmBounds.z),
    },
  );
  group.add(crmHitbox);
  clickables.push(crmHitbox);

  // Standing division sign for CRM
  const crmSignGroup = new THREE.Group();
  crmSignGroup.position.set(19.35, 0, 2.95);
  const crmSignBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.24), frameMat);
  crmSignBase.position.y = 0.03;
  crmSignGroup.add(crmSignBase);
  const crmSignBoard = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.5, 0.04), frameMat);
  crmSignBoard.position.y = 0.3;
  crmSignBoard.castShadow = true;
  crmSignGroup.add(crmSignBoard);
  const crmSignTex = createStandingSignTexture('Divisi CRM', 'Tari · Budi', maxAnisotropy, '#0F766E');
  const crmSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.46),
    new THREE.MeshStandardMaterial({ map: crmSignTex, roughness: 0.55, metalness: 0.02 }),
  );
  crmSignFace.position.set(0, 0.3, 0.022);
  crmSignGroup.add(crmSignFace);
  group.add(crmSignGroup);

  // Corner potted plant in CRM room
  const crmPlant = buildPottedPlant(0.86, 6);
  crmPlant.position.set(20.05, 0, -2.85);
  group.add(crmPlant);

  // Small catalog & stock cabinet along back-left near divider
  const crmCab = new THREE.Group();
  crmCab.position.set(15.25, 0, -3.12);
  const crmCabBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.78, 0.5),
    new THREE.MeshStandardMaterial({ color: '#CBE0DC', roughness: 0.62, metalness: 0.06 }),
  );
  crmCabBody.position.y = 0.39;
  crmCabBody.castShadow = true;
  crmCabBody.receiveShadow = true;
  crmCab.add(crmCabBody);
  const crmCabTop = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.05, 0.54), frameMat);
  crmCabTop.position.y = 0.8;
  crmCab.add(crmCabTop);
  // Subtle physical green shield lamp symbolizing 3 Pengaman WA active
  const shieldLampMat = new THREE.MeshStandardMaterial({
    color: '#10B981',
    emissive: '#0F766E',
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.15,
  });
  const shieldLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.12, 16), shieldLampMat);
  shieldLamp.position.set(0, 0.885, 0);
  crmCab.add(shieldLamp);
  group.add(crmCab);

  // === PAPAN KONTROL DIVISI CRM & 3 PENGAMAN WA (WALL-MOUNTED DYNAMIC CANVAS) ===
  const crmBoardCanvas = document.createElement('canvas');
  crmBoardCanvas.width = 768;
  crmBoardCanvas.height = 460;
  const crmBoardTex = new THREE.CanvasTexture(crmBoardCanvas);
  crmBoardTex.colorSpace = THREE.SRGBColorSpace;
  crmBoardTex.anisotropy = Math.max(1, maxAnisotropy);

  const crmBoardGroup = new THREE.Group();
  crmBoardGroup.position.set(17.65, 1.98, -3.51);
  const crmBoardBezel = new THREE.Mesh(
    new THREE.BoxGeometry(3.85, 2.28, 0.08),
    new THREE.MeshStandardMaterial({ color: '#1F3633', roughness: 0.35, metalness: 0.6 }),
  );
  crmBoardBezel.castShadow = true;
  crmBoardGroup.add(crmBoardBezel);
  const crmBoardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.66, 2.1),
    new THREE.MeshStandardMaterial({
      map: crmBoardTex,
      emissive: '#FFFFFF',
      emissiveMap: crmBoardTex,
      emissiveIntensity: 0.38,
      roughness: 0.22,
      metalness: 0.05,
    }),
  );
  crmBoardScreen.position.z = 0.044;
  crmBoardGroup.add(crmBoardScreen);
  group.add(crmBoardGroup);

  const crmBoardHitbox = createHitbox(3.85, 2.28, 0.4, [17.65, 1.98, -3.4], {
    id: 'board-crm',
    kind: 'division',
    divisionId: CRM_DIVISION.id,
    label: 'Papan CRM & 3 Pengaman WA',
    subtitle: 'Klik untuk membuka Divisi CRM (Tari & Budi)',
    anchorWorld: new THREE.Vector3(17.65, 3.15, -3.4),
  });
  group.add(crmBoardHitbox);
  clickables.push(crmBoardHitbox);

  // === 2 WORKSTATIONS & AVATARS (TARI & BUDI) ===
  for (const agent of CRM_DIVISION.agents) {
    const built = buildWorkstationAndAgent(agent, CRM_DIVISION.id, maxAnisotropy, contactShadowTex);
    group.add(built.group);
    clickables.push(...built.clickables);
    highlightMeshes.set(`agent-${agent.id}`, built.highlightTargets);
    avatarRigs.push(built.rig);
  }

  highlightMeshes.set('division-crm', [crmInlay]);

  const updateBoards = (
    summaries: DailySummary[],
    selectedSummary: DailySummary,
    finance: FinanceSummary,
    marketing: MarketingBoardStats,
    crm: CrmBoardStats,
    source: DataSourceMode,
  ) => {
    drawWhiteboardCanvas(whiteboardCanvas, selectedSummary, source);
    whiteboardTex.needsUpdate = true;

    drawAnalyticsMonitorCanvas(monitorCanvas, summaries, selectedSummary.date);
    monitorTex.needsUpdate = true;

    drawFinanceBoardCanvas(finBoardCanvas, finance, source);
    finBoardTex.needsUpdate = true;

    drawMarketingBoardCanvas(mktBoardCanvas, marketing);
    mktBoardTex.needsUpdate = true;

    drawCrmBoardCanvas(crmBoardCanvas, crm);
    crmBoardTex.needsUpdate = true;

    const allGuardsSafe = crm.safeguardsActiveCount === 3;
    shieldLampMat.color.set(allGuardsSafe ? '#10B981' : '#F59E0B');
    shieldLampMat.emissive.set(allGuardsSafe ? '#059669' : '#D97706');
    shieldLampMat.emissiveIntensity = allGuardsSafe ? 0.45 : 0.9;

    const alarm = finance.isAlarmActive;
    beaconMat.color.set(alarm ? '#EF4444' : '#10B981');
    beaconMat.emissive.set(alarm ? '#DC2626' : '#059669');
    beaconMat.emissiveIntensity = alarm ? 1.4 : 0.35;

    milaBeaconMat.color.set(alarm ? '#EF4444' : '#10B981');
    milaBeaconMat.emissive.set(alarm ? '#DC2626' : '#059669');
    milaBeaconMat.emissiveIntensity = alarm ? 1.4 : 0.35;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        });
      }
    });
    contactShadowTex.dispose();
    whiteboardTex.dispose();
    monitorTex.dispose();
    finBoardTex.dispose();
    mktBoardTex.dispose();
    crmBoardTex.dispose();
  };

  return {
    group,
    clickables,
    highlightMeshes,
    avatarRigs,
    clockHands: {
      hour: hourHandPivot,
      minute: minHandPivot,
      second: secHandPivot,
    },
    financeAnchors,
    updateBoards,
    dispose,
  };
}
