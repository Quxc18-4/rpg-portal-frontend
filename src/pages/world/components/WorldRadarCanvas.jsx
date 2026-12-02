import { useEffect, useRef, useState } from 'react';
import { getTerritoryRadius } from '../../../utils/worldLocalization.util';

const MIN_ZOOM = 0.08;
const MAX_ZOOM = 4.0;
const DEN_SUPPRESSION_RADIUS = 150;
const DEFAULT_WAYSTONE_RADIUS = 50;

// Mã màu Zone theo Stage: Trắng Bạc -> Xanh Lá -> Xanh Dương -> Tím
const STAGE_PALETTE = {
  1: {
    fill: 'rgba(255, 255, 255, 0.72)',
    dot: 'rgba(71, 85, 105, 0.45)',
    stroke: '#64748B',
    text: '#334155',
  },
  2: {
    fill: 'rgba(22, 163, 74, 0.15)',
    dot: 'rgba(22, 163, 74, 0.48)',
    stroke: '#16A34A',
    text: '#15803D',
  },
  3: {
    fill: 'rgba(37, 99, 235, 0.15)',
    dot: 'rgba(37, 99, 235, 0.48)',
    stroke: '#2563EB',
    text: '#1D4ED8',
  },
  4: {
    fill: 'rgba(124, 58, 237, 0.16)',
    dot: 'rgba(124, 58, 237, 0.50)',
    stroke: '#7C3AED',
    text: '#6D28D9',
  },
};

function getNiceGridStep(zoom) {
  const targetPx = 110;
  const rawBlocks = targetPx / zoom;
  const steps = [16, 32, 64, 100, 128, 250, 500, 1000, 2000, 5000];
  for (const s of steps) {
    if (s >= rawBlocks) return s;
  }
  return 5000;
}

function createDiagonalHatchPattern(ctx, strokeStyle = 'rgba(20, 20, 22, 0.34)') {
  const tile = document.createElement('canvas');
  tile.width = 10;
  tile.height = 10;
  const tCtx = tile.getContext('2d');
  if (!tCtx) return null;

  tCtx.strokeStyle = strokeStyle;
  tCtx.lineWidth = 1.25;
  tCtx.beginPath();
  tCtx.moveTo(-2, 10);
  tCtx.lineTo(10, -2);
  tCtx.moveTo(0, 12);
  tCtx.lineTo(12, 0);
  tCtx.stroke();

  return ctx.createPattern(tile, 'repeat');
}

function createDotMatrixPattern(ctx, dotColor) {
  const tile = document.createElement('canvas');
  tile.width = 10;
  tile.height = 10;
  const tCtx = tile.getContext('2d');
  if (!tCtx) return null;

  tCtx.fillStyle = dotColor;
  tCtx.fillRect(2, 2, 2, 2);
  tCtx.fillRect(7, 7, 2, 2);

  return ctx.createPattern(tile, 'repeat');
}

function drawCenteredLabel(ctx, text, x, y, textColor) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(244, 243, 239, 0.94)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = textColor;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawTacticalLockReticle(ctx, sx, sy, size = 14) {
  const arm = 6;
  ctx.save();
  ctx.strokeStyle = '#141416';
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Góc trên trái
  ctx.moveTo(sx - size, sy - size + arm);
  ctx.lineTo(sx - size, sy - size);
  ctx.lineTo(sx - size + arm, sy - size);
  // Góc trên phải
  ctx.moveTo(sx + size - arm, sy - size);
  ctx.lineTo(sx + size, sy - size);
  ctx.lineTo(sx + size, sy - size + arm);
  // Góc dưới phải
  ctx.moveTo(sx + size, sy + size - arm);
  ctx.lineTo(sx + size, sy + size);
  ctx.lineTo(sx + size - arm, sy + size);
  // Góc dưới trái
  ctx.moveTo(sx - size + arm, sy + size);
  ctx.lineTo(sx - size, sy + size);
  ctx.lineTo(sx - size, sy + size - arm);
  ctx.stroke();
  ctx.restore();
}

export default function WorldRadarCanvas({
  safezones = [],
  zones = [],
  dens = [],
  waystones = [],
  selectedEntity,
  onSelectEntity,
  focusTarget,
  isFullscreen = false,
  onToggleFullscreen,
  lang = 'vi',
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const offscreenRef = useRef(null);
  const animRef = useRef(null);
  const dragRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originZ: 0,
    moved: false,
  });

  const [camera, setCamera] = useState({ x: 0, z: 0, zoom: 0.25 });
  const [isDragging, setIsDragging] = useState(false);
  const [hoverCoords, setHoverCoords] = useState({ x: 0, z: 0 });
  const [hoveredPin, setHoveredPin] = useState(null);
  const [canvasSize, setCanvasSize] = useState({ width: 1100, height: 680 });

  const viewStateRef = useRef({ camera, canvasSize });
  useEffect(() => {
    viewStateRef.current = { camera, canvasSize };
  }, [camera, canvasSize]);

  const cancelCameraAnimation = () => {
    if (animRef.current !== null) {
      window.cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  };

  const animateCameraTo = (target, duration = 220) => {
    cancelCameraAnimation();
    const startCam = viewStateRef.current.camera;
    const endX = target.x !== undefined ? target.x : startCam.x;
    const endZ = target.z !== undefined ? target.z : startCam.z;
    const endZoom =
      target.zoom !== undefined
        ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(target.zoom.toFixed(4))))
        : startCam.zoom;

    if (
      Math.abs(endX - startCam.x) < 0.5 &&
      Math.abs(endZ - startCam.z) < 0.5 &&
      Math.abs(endZoom - startCam.zoom) < 0.001
    ) {
      setCamera({ x: Math.round(endX), z: Math.round(endZ), zoom: endZoom });
      return;
    }

    const startTime = performance.now();
    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const ease = 1 - Math.pow(1 - t, 3);

      setCamera({
        x: Math.round(startCam.x + (endX - startCam.x) * ease),
        z: Math.round(startCam.z + (endZ - startCam.z) * ease),
        zoom: Number((startCam.zoom + (endZoom - startCam.zoom) * ease).toFixed(4)),
      });

      if (t < 1) {
        animRef.current = window.requestAnimationFrame(step);
      } else {
        animRef.current = null;
      }
    };

    animRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => cancelCameraAnimation();
  }, []);

  useEffect(() => {
    if (!focusTarget || typeof focusTarget.x !== 'number' || typeof focusTarget.z !== 'number') {
      return;
    }
    const currentZoom = viewStateRef.current.camera.zoom;
    animateCameraTo(
      {
        x: focusTarget.x,
        z: focusTarget.z,
        zoom: currentZoom < 0.55 ? 0.55 : currentZoom,
      },
      240
    );
  }, [focusTarget]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const updateSize = (rectWidth) => {
      const w = Math.max(360, Math.floor(rectWidth));
      const h = isFullscreen
        ? Math.max(520, window.innerHeight - 135)
        : Math.max(600, Math.min(820, Math.floor(window.innerHeight * 0.7)));
      setCanvasSize({ width: w, height: h });
    };

    updateSize(el.getBoundingClientRect().width);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      cancelCameraAnimation();

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const { camera: cam, canvasSize: size } = viewStateRef.current;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Number((cam.zoom * factor).toFixed(4)))
      );
      if (nextZoom === cam.zoom) return;

      const wx = cam.x + (sx - size.width / 2) / cam.zoom;
      const wz = cam.z + (sy - size.height / 2) / cam.zoom;

      setCamera({
        x: Math.round(wx - (sx - size.width / 2) / nextZoom),
        z: Math.round(wz - (sy - size.height / 2) / nextZoom),
        zoom: nextZoom,
      });
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  const worldToScreen = (wx, wz, cam = camera, size = canvasSize) => ({
    sx: size.width / 2 + (wx - cam.x) * cam.zoom,
    sy: size.height / 2 + (wz - cam.z) * cam.zoom,
  });

  const screenToWorld = (sx, sy, cam = camera, size = canvasSize) => ({
    wx: Math.round(cam.x + (sx - size.width / 2) / cam.zoom),
    wz: Math.round(cam.z + (sy - size.height / 2) / cam.zoom),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { width, height } = canvasSize;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }
    const offCanvas = offscreenRef.current;
    offCanvas.width = width * dpr;
    offCanvas.height = height * dpr;
    const offCtx = offCanvas.getContext('2d');
    offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const hatchPattern = createDiagonalHatchPattern(offCtx, 'rgba(20, 20, 22, 0.36)');
    const deadDotPattern = createDotMatrixPattern(offCtx, 'rgba(82, 82, 91, 0.42)');
    const stageDotPatterns = {
      1: createDotMatrixPattern(offCtx, STAGE_PALETTE[1].dot),
      2: createDotMatrixPattern(offCtx, STAGE_PALETTE[2].dot),
      3: createDotMatrixPattern(offCtx, STAGE_PALETTE[3].dot),
      4: createDotMatrixPattern(offCtx, STAGE_PALETTE[4].dot),
    };

    const { x: camX, z: camZ, zoom } = camera;

    // 1. Nền giấy chiến thuật
    ctx.fillStyle = '#F4F3EF';
    ctx.fillRect(0, 0, width, height);

    // 2. Lưới tọa độ block
    const gridStep = getNiceGridStep(zoom);
    const minWorldX = camX - width / (2 * zoom);
    const maxWorldX = camX + width / (2 * zoom);
    const minWorldZ = camZ - height / (2 * zoom);
    const maxWorldZ = camZ + height / (2 * zoom);

    const startGridX = Math.floor(minWorldX / gridStep) * gridStep;
    const startGridZ = Math.floor(minWorldZ / gridStep) * gridStep;

    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';

    for (let gx = startGridX; gx <= maxWorldX; gx += gridStep) {
      const { sx } = worldToScreen(gx, 0);
      ctx.strokeStyle = gx === 0 ? '#18181B' : '#DCD9D0';
      ctx.beginPath();
      ctx.moveTo(Math.round(sx) + 0.5, 0);
      ctx.lineTo(Math.round(sx) + 0.5, height);
      ctx.stroke();

      if (sx > 24 && sx < width - 36) {
        ctx.fillStyle = gx === 0 ? '#141416' : '#71717A';
        ctx.fillText(`X:${gx}`, sx + 3, 12);
      }
    }

    for (let gz = startGridZ; gz <= maxWorldZ; gz += gridStep) {
      const { sy } = worldToScreen(0, gz);
      ctx.strokeStyle = gz === 0 ? '#18181B' : '#DCD9D0';
      ctx.beginPath();
      ctx.moveTo(0, Math.round(sy) + 0.5);
      ctx.lineTo(width, Math.round(sy) + 0.5);
      ctx.stroke();

      if (sy > 22 && sy < height - 12) {
        ctx.fillStyle = gz === 0 ? '#141416' : '#71717A';
        ctx.fillText(`Z:${gz}`, 4, sy - 3);
      }
    }

    const rank1Safezones = safezones.map((sz) => {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const radiusBlocks = getTerritoryRadius(sz, 'SAFEZONE');
      return { raw: sz, sx, sy, rPx: Math.max(8, radiusBlocks * zoom) };
    });

    const rank2Waystones = waystones
      .filter((ws) => Boolean(ws.coordinates))
      .map((ws) => {
        const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
        const radiusBlocks = getTerritoryRadius(ws, 'WAYSTONE');
        return { raw: ws, sx, sy, rPx: Math.max(8, radiusBlocks * zoom) };
      });

    const rank3Dens = dens.map((den) => {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      return { raw: den, sx, sy, rPx: Math.max(10, DEN_SUPPRESSION_RADIUS * zoom) };
    });

    const rank4Zones = zones.map((z) => {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const radiusBlocks = getTerritoryRadius(z, 'ZONE');
      return { raw: z, sx, sy, rPx: Math.max(10, radiusBlocks * zoom) };
    });

    const drawTerritoryWithOverrides = (
      circle,
      higherCircles,
      {
        fillStyle,
        strokeStyle,
        lineDash = [],
        isSelected = false,
        secondaryRingColor = null,
        secondaryRingDash = [],
        secondaryRingOffset = 3,
      }
    ) => {
      offCtx.save();
      offCtx.globalCompositeOperation = 'source-over';
      offCtx.clearRect(0, 0, width, height);
      offCtx.fillStyle = fillStyle;
      offCtx.beginPath();
      offCtx.arc(circle.sx, circle.sy, circle.rPx, 0, Math.PI * 2);
      offCtx.fill();

      if (higherCircles.length > 0) {
        offCtx.globalCompositeOperation = 'destination-out';
        offCtx.fillStyle = '#000000';
        for (const h of higherCircles) {
          offCtx.beginPath();
          offCtx.arc(h.sx, h.sy, h.rPx, 0, Math.PI * 2);
          offCtx.fill();
        }
      }
      offCtx.restore();
      ctx.drawImage(offCanvas, 0, 0, width, height);

      if (higherCircles.length > 0 && hatchPattern) {
        offCtx.save();
        offCtx.globalCompositeOperation = 'source-over';
        offCtx.clearRect(0, 0, width, height);
        offCtx.fillStyle = '#000000';
        for (const h of higherCircles) {
          offCtx.beginPath();
          offCtx.arc(h.sx, h.sy, h.rPx, 0, Math.PI * 2);
          offCtx.fill();
        }

        offCtx.globalCompositeOperation = 'source-in';
        offCtx.fillStyle = hatchPattern;
        offCtx.beginPath();
        offCtx.arc(circle.sx, circle.sy, circle.rPx, 0, Math.PI * 2);
        offCtx.fill();
        offCtx.restore();
        ctx.drawImage(offCanvas, 0, 0, width, height);
      }

      ctx.save();
      ctx.setLineDash(lineDash);
      ctx.lineWidth = isSelected ? 2.5 : 1.75;
      ctx.strokeStyle = isSelected ? '#141416' : strokeStyle;
      ctx.beginPath();
      ctx.arc(circle.sx, circle.sy, circle.rPx, 0, Math.PI * 2);
      ctx.stroke();

      if (secondaryRingColor && circle.rPx + secondaryRingOffset > 6) {
        ctx.setLineDash(secondaryRingDash);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = secondaryRingColor;
        ctx.beginPath();
        ctx.arc(circle.sx, circle.sy, circle.rPx + secondaryRingOffset, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    };

    // --- LỚP 4: ZONES ---
    const higherThanZones = [...rank1Safezones, ...rank2Waystones, ...rank3Dens];
    for (const item of rank4Zones) {
      const z = item.raw;
      const isDead = z.state === 'DEAD_ZONE';
      const isCave = z.layer === 'UNDERGROUND';
      const isSelected = selectedEntity?.kind === 'ZONE' && selectedEntity?.id === z.id;
      const stage = Math.min(4, Math.max(1, Number(z.growthStage || 1)));
      const palette = STAGE_PALETTE[stage] || STAGE_PALETTE[1];

      const strokeStyle = isDead ? '#52525B' : palette.stroke;
      const dotPattern = isDead ? deadDotPattern : stageDotPatterns[stage];
      const fillStyle = isCave
        ? dotPattern || 'rgba(100, 116, 139, 0.14)'
        : isDead
        ? 'rgba(82, 82, 91, 0.12)'
        : palette.fill;

      drawTerritoryWithOverrides(item, higherThanZones, {
        fillStyle,
        strokeStyle,
        lineDash: isDead ? [2, 4] : isCave ? [6, 4] : [],
        isSelected,
        secondaryRingColor: isCave ? strokeStyle : null,
        secondaryRingDash: isCave ? [3, 4] : [],
        secondaryRingOffset: -4,
      });

      if (isCave) {
        ctx.fillStyle = '#F4F3EF';
        ctx.fillRect(item.sx - 4, item.sy - 4, 8, 8);
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 1.75;
        ctx.strokeRect(item.sx - 4, item.sy - 4, 8, 8);
      } else {
        ctx.fillStyle = strokeStyle;
        ctx.fillRect(item.sx - 3.5, item.sy - 3.5, 7, 7);
        if (stage === 1 && !isDead) {
          ctx.strokeStyle = '#141416';
          ctx.lineWidth = 1;
          ctx.strokeRect(item.sx - 3.5, item.sy - 3.5, 7, 7);
        }
      }

      if (zoom >= 0.14 || isSelected) {
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        const compactLabel =
          zoom >= 0.75
            ? `S${stage} Lv.${z.level} • ${z.localizedName || z.displayName}`
            : `S${stage} • Lv.${z.level}`;

        const labelY = isCave ? item.sy + 14 : item.sy - 11;
        drawCenteredLabel(ctx, compactLabel, item.sx, labelY, isDead ? '#52525B' : palette.text);
      }
    }

    // --- LỚP 3: DEN & RIFT ---
    const higherThanDens = [...rank1Safezones, ...rank2Waystones];
    for (const item of rank3Dens) {
      const den = item.raw;
      const isRift = Boolean(den.isRift) || (den.coordinates?.y ?? 64) < 50;
      const isSelected = selectedEntity?.kind === 'DEN' && selectedEntity?.id === den.id;

      drawTerritoryWithOverrides(item, higherThanDens, {
        fillStyle: 'rgba(220, 38, 38, 0.14)',
        strokeStyle: '#DC2626',
        lineDash: isRift ? [6, 4] : [],
        isSelected,
      });

      ctx.beginPath();
      if (isRift) {
        ctx.moveTo(item.sx - 6, item.sy - 5);
        ctx.lineTo(item.sx + 6, item.sy - 5);
        ctx.lineTo(item.sx, item.sy + 7);
      } else {
        ctx.moveTo(item.sx, item.sy - 7);
        ctx.lineTo(item.sx + 6, item.sy + 5);
        ctx.lineTo(item.sx - 6, item.sy + 5);
      }
      ctx.closePath();
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeStyle = '#141416';
      ctx.stroke();

      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      const denLabel =
        zoom >= 0.75
          ? `${isRift ? 'RIFT' : 'DEN'} Lv.${den.level} • ${den.localizedMob || den.mobType || ''}`
          : `${isRift ? 'RIFT' : 'DEN'} • Lv.${den.level}`;
      drawCenteredLabel(ctx, denLabel, item.sx, isRift ? item.sy + 14 : item.sy - 12, '#B91C1C');
    }

    // --- LỚP 2: WAYSTONE ---
    for (const item of rank2Waystones) {
      const ws = item.raw;
      const isSelected = selectedEntity?.kind === 'WAYSTONE' && selectedEntity?.id === ws.id;
      const hasBlockProt = Boolean(ws.blockProtection?.current);

      drawTerritoryWithOverrides(item, rank1Safezones, {
        fillStyle: 'rgba(2, 132, 199, 0.14)',
        strokeStyle: '#0284C7',
        lineDash: hasBlockProt ? [] : [5, 3],
        isSelected,
        secondaryRingColor: hasBlockProt ? '#0369A1' : null,
        secondaryRingDash: [],
        secondaryRingOffset: 3,
      });

      ctx.save();
      ctx.translate(item.sx, item.sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ws.accessLevel === 'PRIVATE' ? '#0369A1' : '#0EA5E9';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeStyle = '#141416';
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();

      if (zoom >= 0.25 || isSelected) {
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        const wsTag = ws.accessLevel === 'PRIVATE' ? '[WS-PVT]' : '[WS]';
        drawCenteredLabel(
          ctx,
          `${wsTag} ${ws.customName || ws.waystoneId}`,
          item.sx,
          item.sy - 12,
          '#0369A1'
        );
      }
    }

    // --- LỚP 1: SAFEZONE ---
    for (const item of rank1Safezones) {
      const sz = item.raw;
      const isSelected = selectedEntity?.kind === 'SAFEZONE' && selectedEntity?.id === sz.id;

      ctx.save();
      ctx.fillStyle = sz.isOutpost ? 'rgba(234, 179, 8, 0.18)' : 'rgba(234, 179, 8, 0.26)';
      ctx.beginPath();
      ctx.arc(item.sx, item.sy, item.rPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeStyle = isSelected ? '#141416' : '#CA8A04';
      ctx.stroke();

      if (!sz.isOutpost && item.rPx > 14) {
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = 'rgba(161, 98, 7, 0.65)';
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, item.rPx - 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#CA8A04';
      ctx.fillRect(item.sx - 4.5, item.sy - 4.5, 9, 9);
      ctx.strokeStyle = '#141416';
      ctx.lineWidth = 1;
      ctx.strokeRect(item.sx - 4.5, item.sy - 4.5, 9, 9);

      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      drawCenteredLabel(
        ctx,
        `${sz.isOutpost ? '[OUTPOST]' : '[TOWN]'} ${sz.displayName}`,
        item.sx,
        item.sy - 13,
        '#A16207'
      );
    }

    // Khung khóa mục tiêu 4 góc sắc cạnh
    if (selectedEntity?.coordinates) {
      const { sx, sy } = worldToScreen(selectedEntity.coordinates.x, selectedEntity.coordinates.z);
      drawTacticalLockReticle(ctx, sx, sy, 15);
    }

    // Thẻ tên đầy đủ khi di chuột trực tiếp qua tâm điểm
    if (hoveredPin?.coordinates) {
      const { sx, sy } = worldToScreen(hoveredPin.coordinates.x, hoveredPin.coordinates.z);
      ctx.save();
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx - 10, sy - 10, 20, 20);
      ctx.restore();

      const title =
        hoveredPin.localizedName ||
        hoveredPin.localizedMob ||
        hoveredPin.displayName ||
        hoveredPin.customName ||
        hoveredPin.id;
      const badgeText =
        hoveredPin.kind === 'ZONE'
          ? `[S${hoveredPin.growthStage} • Lv.${hoveredPin.level} • ${getTerritoryRadius(hoveredPin, 'ZONE')}m] ${title}`
          : hoveredPin.kind === 'DEN'
          ? `[${hoveredPin.isRift ? 'RIFT' : 'DEN'} • Lv.${hoveredPin.level} • 150m] ${title}`
          : title;

      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      const textWidth = ctx.measureText(badgeText).width;
      const boxW = textWidth + 14;
      const boxH = 20;
      const boxX = Math.min(width - boxW - 6, Math.max(6, sx - boxW / 2));
      const boxY = Math.max(6, sy - 34);

      ctx.fillStyle = '#141416';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(badgeText, boxX + 7, boxY + 14);
    }
  }, [camera, canvasSize, safezones, zones, dens, waystones, selectedEntity, hoveredPin]);

  const findPinNearPoint = (px, py) => {
    const hits = [];
    for (const sz of safezones) {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 14) hits.push({ priority: 1, dist, entity: { ...sz, kind: 'SAFEZONE' } });
    }
    for (const ws of waystones) {
      if (!ws.coordinates) continue;
      const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 14) hits.push({ priority: 2, dist, entity: { ...ws, kind: 'WAYSTONE' } });
    }
    for (const den of dens) {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 15) hits.push({ priority: 3, dist, entity: { ...den, kind: 'DEN' } });
    }
    for (const z of zones) {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const dist = Math.hypot(px - sx, py - sy);
      if (dist <= 14) hits.push({ priority: 4, dist, entity: { ...z, kind: 'ZONE' } });
    }
    if (hits.length === 0) return null;
    hits.sort((a, b) => a.priority - b.priority || a.dist - b.dist);
    return hits[0].entity;
  };

  const handleMouseDown = (e) => {
    cancelCameraAnimation();
    setIsDragging(true);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: camera.x,
      originZ: camera.z,
      moved: false,
    };
  };

  const handleMouseMove = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const { wx, wz } = screenToWorld(sx, sy);
      setHoverCoords({ x: wx, z: wz });

      if (!dragRef.current.dragging) {
        setHoveredPin(findPinNearPoint(sx, sy));
      }
    }

    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragRef.current.moved = true;
    }
    setCamera((prev) => ({
      ...prev,
      x: Math.round(dragRef.current.originX - dx / prev.zoom),
      z: Math.round(dragRef.current.originZ - dy / prev.zoom),
    }));
  };

  const handleMouseUp = (e) => {
    const wasDragging = dragRef.current.dragging && dragRef.current.moved;
    dragRef.current.dragging = false;
    setIsDragging(false);
    if (wasDragging) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const candidates = [];
    for (const sz of safezones) {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, getTerritoryRadius(sz, 'SAFEZONE') * camera.zoom);
      if (dist <= 14) candidates.push({ priority: 1, dist, entity: { ...sz, kind: 'SAFEZONE' } });
      else if (dist <= rPx) candidates.push({ priority: 11, dist, entity: { ...sz, kind: 'SAFEZONE' } });
    }
    for (const ws of waystones) {
      if (!ws.coordinates) continue;
      const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, (ws.radius || DEFAULT_WAYSTONE_RADIUS) * camera.zoom);
      if (dist <= 14) candidates.push({ priority: 2, dist, entity: { ...ws, kind: 'WAYSTONE' } });
      else if (dist <= rPx) candidates.push({ priority: 12, dist, entity: { ...ws, kind: 'WAYSTONE' } });
    }
    for (const den of dens) {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(14, DEN_SUPPRESSION_RADIUS * camera.zoom);
      if (dist <= 15) candidates.push({ priority: 3, dist, entity: { ...den, kind: 'DEN' } });
      else if (dist <= rPx) candidates.push({ priority: 13, dist, entity: { ...den, kind: 'DEN' } });
    }
    for (const z of zones) {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, getTerritoryRadius(z, 'ZONE') * camera.zoom);
      if (dist <= 14) candidates.push({ priority: 4, dist, entity: { ...z, kind: 'ZONE' } });
      else if (dist <= rPx) candidates.push({ priority: 14, dist, entity: { ...z, kind: 'ZONE' } });
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.priority - b.priority || a.dist - b.dist);
      onSelectEntity?.(candidates[0].entity);
    }
  };

  const applyButtonZoom = (multiplier) => {
    const current = viewStateRef.current.camera;
    animateCameraTo({ zoom: current.zoom * multiplier }, 170);
  };

  const scaleBlocks = Math.round(100 / camera.zoom);
  const canvasCursorClass = isDragging
    ? 'cursor-grabbing'
    : hoveredPin
    ? 'cursor-pointer'
    : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      className="rounded-none border-2 border-border-strong bg-surface font-mono text-xs"
    >
      {/* Thanh điều khiển Radar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-strong bg-subheader px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="font-bold text-ink-primary">
            [CURSOR: X={hoverCoords.x}, Z={hoverCoords.z}]
          </span>
          <span className="text-[11px] text-ink-secondary">
            | {lang === 'vi' ? 'TỶ LỆ' : 'SCALE'}:{' '}
            <strong className="text-accent-emerald">
              {Math.abs(camera.zoom - 1) < 0.01
                ? '1:1 (1 BLK = 1 PX)'
                : `${camera.zoom.toFixed(2)}x`}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => applyButtonZoom(0.75)}
            className="cursor-pointer rounded-none border border-border-strong bg-surface px-2 py-0.5 font-bold transition-colors duration-150 hover:bg-canvas"
          >
            [-]
          </button>
          <button
            type="button"
            onClick={() => animateCameraTo({ zoom: 0.25 }, 180)}
            className="cursor-pointer rounded-none border border-border-strong bg-surface px-2 py-0.5 font-bold transition-colors duration-150 hover:bg-canvas"
          >
            [0.25x]
          </button>
          <button
            type="button"
            onClick={() => animateCameraTo({ zoom: 1 }, 180)}
            className={`cursor-pointer rounded-none border border-border-strong px-2 py-0.5 font-bold transition-colors duration-150 ${
              Math.abs(camera.zoom - 1) < 0.01
                ? 'bg-accent-emerald text-white'
                : 'bg-surface text-ink-primary hover:bg-canvas'
            }`}
          >
            [1:1 PX]
          </button>
          <button
            type="button"
            onClick={() => applyButtonZoom(1.35)}
            className="cursor-pointer rounded-none border border-border-strong bg-surface px-2 py-0.5 font-bold transition-colors duration-150 hover:bg-canvas"
          >
            [+]
          </button>
          <button
            type="button"
            onClick={() => animateCameraTo({ x: 0, z: 0 }, 240)}
            className="ml-1 cursor-pointer rounded-none border border-border-strong bg-ink-primary px-2.5 py-0.5 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald"
          >
            [0, 0]
          </button>
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="ml-1 cursor-pointer rounded-none border border-border-strong bg-accent-amber px-2.5 py-0.5 font-bold text-white transition-colors duration-150 hover:bg-ink-primary"
            >
              {isFullscreen
                ? lang === 'vi'
                  ? '[THU NHỎ (ESC)]'
                  : '[EXIT FULL (ESC)]'
                : lang === 'vi'
                ? '[TOÀN MÀN HÌNH]'
                : '[FULLSCREEN]'}
            </button>
          )}
        </div>
      </div>

      {/* Thanh chú giải ký hiệu */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-canvas px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-[#A16207]">[■ SAFEZONE]</span>
          <span className="font-bold text-[#0284C7]">[◆ WAYSTONE]</span>
          <span className="font-bold text-[#DC2626]">[▲ DEN / ▼ RIFT (150m)]</span>
          <span className="font-bold text-[#475569]">[S1: 50m]</span>
          <span className="font-bold text-[#16A34A]">[S2: 100m]</span>
          <span className="font-bold text-[#2563EB]">[S3: 150m]</span>
          <span className="font-bold text-[#7C3AED]">[S4: 200m]</span>
          <span className="font-bold text-ink-primary">
            {lang === 'vi' ? '[■ MẶT ĐẤT: NỀN TRƠN]' : '[■ SURFACE: SOLID]'}
          </span>
          <span className="font-bold text-ink-secondary">
            {lang === 'vi' ? '[□ HANG ĐỘNG: CHẤM BI + VIỀN KÉP]' : '[□ CAVE: DOTS + DOUBLE DASH]'}
          </span>
        </div>
      </div>

      {/* Khung vẽ bản đồ */}
      <div className="relative select-none overflow-hidden">
        <canvas
          ref={canvasRef}
          style={{ width: `${canvasSize.width}px`, height: `${canvasSize.height}px` }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            dragRef.current.dragging = false;
            setIsDragging(false);
            setHoveredPin(null);
          }}
          className={`block ${canvasCursorClass}`}
        />

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-none border border-border-strong bg-surface/95 px-2.5 py-1 text-[10px] font-bold text-ink-primary tabular-nums">
          <div className="mb-1 h-1.5 w-[100px] border-x-2 border-b-2 border-ink-primary" />
          <span>100 PX = {scaleBlocks} BLOCKS</span>
        </div>
      </div>
    </div>
  );
}