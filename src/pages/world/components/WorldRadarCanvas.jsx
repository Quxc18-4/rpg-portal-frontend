import { useEffect, useRef, useState } from 'react';

const ZOOM_LEVELS = [0.15, 0.25, 0.5, 1, 2];

function getNiceGridStep(zoom) {
  const targetPx = 110;
  const rawBlocks = targetPx / zoom;
  const steps = [32, 64, 100, 128, 250, 500, 1000, 2000, 5000];
  for (const s of steps) {
    if (s >= rawBlocks) return s;
  }
  return 5000;
}

export default function WorldRadarCanvas({
  safezones = [],
  zones = [],
  dens = [],
  waystones = [],
  selectedEntity,
  onSelectEntity,
  focusTarget,
  lang = 'vi',
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const dragRef = useRef({ dragging: false, startX: 0, startY: 0, originX: 0, originZ: 0, moved: false });

  // Tâm camera tính theo tọa độ block (X, Z) trong Minecraft
  const [camera, setCamera] = useState({ x: 0, z: 0, zoom: 0.25 });
  const [hoverCoords, setHoverCoords] = useState({ x: 0, z: 0 });
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 500 });

  // Tự động co giãn Canvas theo khung chứa
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = Math.max(420, Math.min(580, Math.floor(w * 0.58)));
        setCanvasSize({ width: w, height: h });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Tự động di chuyển tâm bản đồ tới đối tượng được bấm [XEM BẢN ĐỒ] từ bảng dữ liệu
  useEffect(() => {
    if (!focusTarget || typeof focusTarget.x !== 'number' || typeof focusTarget.z !== 'number') {
      return;
    }
    setCamera((prev) => ({
      ...prev,
      x: focusTarget.x,
      z: focusTarget.z,
      zoom: prev.zoom < 0.5 ? 0.5 : prev.zoom,
    }));
  }, [focusTarget]);

  const worldToScreen = (wx, wz, cam = camera, size = canvasSize) => ({
    sx: size.width / 2 + (wx - cam.x) * cam.zoom,
    sy: size.height / 2 + (wz - cam.z) * cam.zoom,
  });

  const screenToWorld = (sx, sy, cam = camera, size = canvasSize) => ({
    wx: Math.round(cam.x + (sx - size.width / 2) / cam.zoom),
    wz: Math.round(cam.z + (sy - size.height / 2) / cam.zoom),
  });

  // Render bản đồ lên Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasSize.width * dpr;
    canvas.height = canvasSize.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { width, height } = canvasSize;
    const { x: camX, z: camZ, zoom } = camera;

    // 1. Nền giấy chiến thuật phẳng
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

    // 3. Vẽ vùng Safezone (Thành chính & Tiền đồn)
    for (const sz of safezones) {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const rPx = Math.max(6, (sz.radius || 50) * zoom);
      const isSelected = selectedEntity?.kind === 'SAFEZONE' && selectedEntity?.id === sz.id;

      ctx.fillStyle = sz.isOutpost
        ? 'rgba(15, 118, 110, 0.10)'
        : 'rgba(15, 118, 110, 0.18)';
      ctx.beginPath();
      ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.strokeStyle = isSelected ? '#141416' : '#0F766E';
      ctx.stroke();

      // Tâm Safezone (ô vuông đặc)
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);

      if (zoom >= 0.2 || !sz.isOutpost || isSelected) {
        ctx.fillStyle = '#0F766E';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.fillText(`[SAFE] ${sz.displayName}`, sx + 7, sy - 6);
      }
    }

    // 4. Vẽ vùng Zone (Lãnh thổ quái sinh trưởng)
    for (const z of zones) {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const rPx = Math.max(8, (z.radius || 100) * zoom);
      const isDead = z.state === 'DEAD_ZONE';
      const isVipIntel = Boolean(z.vipExclusive);
      const isSelected = selectedEntity?.kind === 'ZONE' && selectedEntity?.id === z.id;

      ctx.fillStyle = isDead
        ? 'rgba(82, 82, 91, 0.10)'
        : isVipIntel
        ? 'rgba(180, 83, 9, 0.12)'
        : 'rgba(185, 28, 28, 0.11)';
      ctx.beginPath();
      ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (isDead) ctx.setLineDash([4, 4]);
      ctx.lineWidth = isSelected ? 2.5 : 1.25;
      ctx.strokeStyle = isSelected ? '#141416' : isDead ? '#52525B' : isVipIntel ? '#B45309' : '#B91C1C';
      ctx.stroke();
      ctx.restore();

      // Tâm Zone
      ctx.fillStyle = isDead ? '#52525B' : isVipIntel ? '#B45309' : '#B91C1C';
      ctx.fillRect(sx - 3.5, sy - 3.5, 7, 7);

      if (zoom >= 0.2 || isSelected) {
        ctx.fillStyle = '#141416';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.fillText(
          `[Z-STG${z.growthStage} Lv.${z.level}] ${z.displayName}`,
          sx + 7,
          sy + 4
        );
      }
    }

    // 5. Vẽ Waystone đã mở khóa tọa độ (OWNER / FRIEND)
    for (const ws of waystones) {
      if (!ws.coordinates) continue;
      const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
      const isSelected = selectedEntity?.kind === 'WAYSTONE' && selectedEntity?.id === ws.id;

      // Hình thoi màu xanh ngọc viền đen
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = ws.accessLevel === 'OWNER' ? '#0F766E' : '#0284C7';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeStyle = '#141416';
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();

      if (zoom >= 0.25 || isSelected) {
        ctx.fillStyle = '#0F766E';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.fillText(`[WS] ${ws.customName || ws.waystoneId}`, sx + 8, sy - 4);
      }
    }

    // 6. Vẽ Den & Rift (Ổ quái & Rãnh nứt)
    for (const den of dens) {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      const isSelected = selectedEntity?.kind === 'DEN' && selectedEntity?.id === den.id;
      const isActive = den.state === 'ACTIVE';

      // Tam giác ngược sắc cạnh
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7);
      ctx.lineTo(sx + 6, sy + 5);
      ctx.lineTo(sx - 6, sy + 5);
      ctx.closePath();
      ctx.fillStyle = den.isRift ? '#6D28D9' : isActive ? '#B91C1C' : '#B45309';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeStyle = '#141416';
      ctx.stroke();

      ctx.fillStyle = den.isRift ? '#6D28D9' : '#B45309';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `[${den.isRift ? 'RIFT' : 'DEN'} Lv.${den.level}] ${den.mobType || ''}`,
        sx + 8,
        sy + 3
      );
    }

    // 7. Vòng khóa mục tiêu đang chọn
    if (selectedEntity?.coordinates) {
      const { sx, sy } = worldToScreen(selectedEntity.coordinates.x, selectedEntity.coordinates.z);
      ctx.strokeStyle = '#141416';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 12, sy - 12, 24, 24);
    }
  }, [camera, canvasSize, safezones, zones, dens, waystones, selectedEntity]);

  const handleMouseDown = (e) => {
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
    if (wasDragging) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Ưu tiên chọn điểm ghim gần con trỏ chuột (bán kính 14px)
    const candidates = [];

    for (const den of dens) {
      const { sx, sy } = worldToScreen(den.coordinates.x, den.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      if (dist <= 15) candidates.push({ dist, entity: { ...den, kind: 'DEN' } });
    }
    for (const ws of waystones) {
      if (!ws.coordinates) continue;
      const { sx, sy } = worldToScreen(ws.coordinates.x, ws.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      if (dist <= 15) candidates.push({ dist, entity: { ...ws, kind: 'WAYSTONE' } });
    }
    for (const sz of safezones) {
      const { sx, sy } = worldToScreen(sz.coordinates.x, sz.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, (sz.radius || 50) * camera.zoom);
      if (dist <= rPx) candidates.push({ dist: dist + 20, entity: { ...sz, kind: 'SAFEZONE' } });
    }
    for (const z of zones) {
      const { sx, sy } = worldToScreen(z.coordinates.x, z.coordinates.z);
      const dist = Math.hypot(clickX - sx, clickY - sy);
      const rPx = Math.max(12, (z.radius || 100) * camera.zoom);
      if (dist <= rPx) candidates.push({ dist: dist + 30, entity: { ...z, kind: 'ZONE' } });
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.dist - b.dist);
      onSelectEntity?.(candidates[0].entity);
    }
  };

  const stepZoom = (delta) => {
    setCamera((prev) => {
      const idx = ZOOM_LEVELS.findIndex((z) => z >= prev.zoom);
      const currentIdx = idx === -1 ? 1 : idx;
      const nextIdx = Math.min(ZOOM_LEVELS.length - 1, Math.max(0, currentIdx + delta));
      return { ...prev, zoom: ZOOM_LEVELS[nextIdx] };
    });
  };

  const scaleBlocks = Math.round(100 / camera.zoom);

  return (
    <div ref={containerRef} className="border-2 border-border-strong bg-surface font-mono text-xs">
      {/* Thanh điều khiển Radar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-strong bg-subheader px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="font-bold text-ink-primary">
            [CURSOR: X={hoverCoords.x}, Z={hoverCoords.z}]
          </span>
          <span className="text-[11px] text-ink-secondary">
            | {lang === 'vi' ? 'TỶ LỆ' : 'SCALE'}:{' '}
            <strong className="text-accent-emerald">
              {camera.zoom === 1 ? '1:1 (1 BLK = 1 PX)' : `${camera.zoom}x`}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => stepZoom(-1)}
            className="border border-border-strong bg-surface px-2 py-0.5 font-bold hover:bg-canvas"
          >
            [-]
          </button>
          <button
            type="button"
            onClick={() => setCamera((prev) => ({ ...prev, zoom: 1 }))}
            className={`border border-border-strong px-2 py-0.5 font-bold ${
              camera.zoom === 1
                ? 'bg-accent-emerald text-white'
                : 'bg-surface text-ink-primary hover:bg-canvas'
            }`}
          >
            [1:1 PX]
          </button>
          <button
            type="button"
            onClick={() => stepZoom(1)}
            className="border border-border-strong bg-surface px-2 py-0.5 font-bold hover:bg-canvas"
          >
            [+]
          </button>
          <button
            type="button"
            onClick={() => setCamera((prev) => ({ ...prev, x: 0, z: 0 }))}
            className="ml-1 border border-border-strong bg-ink-primary px-2.5 py-0.5 font-bold text-white hover:bg-accent-emerald"
          >
            [0, 0]
          </button>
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
          }}
          className="block cursor-crosshair"
        />

        {/* Thước đo tỷ lệ góc dưới trái */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 border border-border-strong bg-surface/95 px-2.5 py-1 text-[10px] font-bold text-ink-primary tabular-nums">
          <div className="mb-1 h-1.5 w-[100px] border-x-2 border-b-2 border-ink-primary" />
          <span>100 PX = {scaleBlocks} BLOCKS</span>
        </div>

        {/* Chú giải ký hiệu góc dưới phải */}
        <div className="pointer-events-none absolute bottom-2.5 right-2.5 flex flex-wrap items-center gap-3 border border-border-strong bg-surface/95 px-2.5 py-1 text-[10px]">
          <span className="font-bold text-accent-emerald">[■ SAFEZONE]</span>
          <span className="font-bold text-accent-crimson">[■ ZONE STG 3-4]</span>
          <span className="font-bold text-accent-amber">[■ ZONE VIP / ▲ DEN]</span>
          <span className="font-bold text-[#6D28D9]">[▲ RIFT]</span>
          <span className="font-bold text-[#0284C7]">[◆ WAYSTONE]</span>
        </div>
      </div>
    </div>
  );
}