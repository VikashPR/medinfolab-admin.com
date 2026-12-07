"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, ZoomIn, ZoomOut, RotateCw, RotateCcw, Check, Move } from "lucide-react";

export interface AvatarFocus {
  x: number; // 0 to 100
  y: number; // 0 to 100
  zoom: number; // 1 to 3
}

interface AvatarEditorModalProps {
  /** Data/Object URL for a newly chosen file, OR remote URL for an existing image */
  imageSrc: string;
  /** True when editing a freshly chosen File (can bake cropped JPEG & upload to Firebase) */
  isNewFile: boolean;
  memberName?: string;
  memberRole?: string;
  initialFocus?: AvatarFocus;
  onCancel: () => void;
  /** Called with cropped Blob when isNewFile is true */
  onSaveCroppedFile?: (blob: Blob) => void;
  /** Called with framing focus when editing an existing URL */
  onSaveFocus?: (focus: AvatarFocus) => void;
}

const VIEW_SIZE = 240;

export function AvatarEditorModal({
  imageSrc,
  isNewFile,
  memberName = "Team Member",
  memberRole = "Researcher",
  initialFocus,
  onCancel,
  onSaveCroppedFile,
  onSaveFocus,
}: AvatarEditorModalProps) {
  const [workingSrc, setWorkingSrc] = useState(imageSrc);
  const [focus, setFocus] = useState<AvatarFocus>(
    initialFocus ?? { x: 50, y: 35, zoom: 1 },
  );
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null,
  );
  const [processing, setProcessing] = useState(false);

  const draggingRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setWorkingSrc(imageSrc);
  }, [imageSrc]);

  const clamp = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, v));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    // Dragging image right moves focal point left (smaller X%); dragging down moves focal point up (smaller Y%)
    const sensitivity = 0.45 / Math.max(1, focus.zoom * 0.7);
    setFocus((prev) => ({
      ...prev,
      x: Math.round(clamp(prev.x - dx * sensitivity, 0, 100) * 10) / 10,
      y: Math.round(clamp(prev.y - dy * sensitivity, 0, 100) * 10) / 10,
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleRotate = () => {
    if (!isNewFile || !imgRef.current) return;
    const img = imgRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalHeight;
    canvas.height = img.naturalWidth;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    setWorkingSrc(canvas.toDataURL("image/png"));
    setFocus({ x: 50, y: 50, zoom: 1 });
  };

  const handleApply = async () => {
    if (!isNewFile) {
      onSaveFocus?.(focus);
      return;
    }

    const img = imgRef.current;
    if (!img || !naturalSize) return;

    try {
      setProcessing(true);
      const OUT_SIZE = 512;
      const canvas = document.createElement("canvas");
      canvas.width = OUT_SIZE;
      canvas.height = OUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // White background behind transparent PNGs
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, OUT_SIZE, OUT_SIZE);

      // Compute exact CSS object-fit: cover + object-position + transform-origin: (x%, y%) scale(zoom) geometry
      const natW = naturalSize.w;
      const natH = naturalSize.h;
      const baseScale = Math.max(OUT_SIZE / natW, OUT_SIZE / natH);
      const coverW = natW * baseScale;
      const coverH = natH * baseScale;

      // Base position inside OUT_SIZE square using object-position (x%, y%)
      const baseX = (OUT_SIZE - coverW) * (focus.x / 100);
      const baseY = (OUT_SIZE - coverH) * (focus.y / 100);

      // Scale around transform-origin (focus.x%, focus.y%) of OUT_SIZE box
      const originX = OUT_SIZE * (focus.x / 100);
      const originY = OUT_SIZE * (focus.y / 100);

      ctx.save();
      ctx.translate(originX, originY);
      ctx.scale(focus.zoom, focus.zoom);
      ctx.translate(-originX, -originY);
      ctx.drawImage(img, baseX, baseY, coverW, coverH);
      ctx.restore();

      canvas.toBlob(
        (blob) => {
          setProcessing(false);
          if (blob) {
            onSaveCroppedFile?.(blob);
          }
        },
        "image/jpeg",
        0.92,
      );
    } catch (err) {
      console.error("Failed to crop image:", err);
      setProcessing(false);
    }
  };

  const previewImgStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: `${focus.x}% ${focus.y}%`,
    transform: `scale(${focus.zoom})`,
    transformOrigin: `${focus.x}% ${focus.y}%`,
    userSelect: "none",
    pointerEvents: "none",
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isNewFile ? "Edit & Crop Profile Photo" : "Adjust Profile Image Framing"}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Drag the image or use the sliders to control how it appears on the website profile.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-[260px_1fr] items-start">
          {/* Interactive Crop Frame */}
          <div className="flex flex-col items-center">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
              className="relative overflow-hidden rounded-2xl border-2 border-slate-300 bg-slate-100 cursor-grab active:cursor-grabbing select-none touch-none shadow-inner"
            >
              <img
                ref={imgRef}
                src={workingSrc}
                alt="Crop workspace"
                style={previewImgStyle}
                onLoad={(e) => {
                  const target = e.currentTarget;
                  setNaturalSize({
                    w: target.naturalWidth,
                    h: target.naturalHeight,
                  });
                }}
                draggable={false}
              />

              {/* Circular profile guide overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/90"
                style={{
                  boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.42)",
                }}
              />

              <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                <Move size={10} />
                <span>Drag to position</span>
              </div>
            </div>

            {/* Quick toolbar */}
            <div className="mt-3 flex items-center gap-2">
              {isNewFile && (
                <button
                  type="button"
                  onClick={handleRotate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCw size={13} />
                  <span>Rotate 90°</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setFocus({ x: 50, y: 35, zoom: 1 })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Controls + Live Profile Previews */}
          <div className="space-y-5">
            {/* Zoom Slider */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <ZoomIn size={14} className="text-slate-500" />
                    Zoom
                  </span>
                  <span className="font-mono text-slate-500">
                    {focus.zoom.toFixed(2)}×
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <ZoomOut size={14} className="text-slate-400 shrink-0" />
                  <input
                    type="range"
                    min={1}
                    max={2.6}
                    step={0.05}
                    value={focus.zoom}
                    onChange={(e) =>
                      setFocus((prev) => ({
                        ...prev,
                        zoom: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-slate-900 cursor-pointer"
                  />
                  <ZoomIn size={14} className="text-slate-400 shrink-0" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 mb-1">
                    <span>Horizontal (X)</span>
                    <span className="font-mono">{Math.round(focus.x)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={focus.x}
                    onChange={(e) =>
                      setFocus((prev) => ({ ...prev, x: Number(e.target.value) }))
                    }
                    className="w-full accent-slate-900 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 mb-1">
                    <span>Vertical (Y)</span>
                    <span className="font-mono">{Math.round(focus.y)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={focus.y}
                    onChange={(e) =>
                      setFocus((prev) => ({ ...prev, y: Number(e.target.value) }))
                    }
                    className="w-full accent-slate-900 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Live Profile Card Previews */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Live Website Profile Preview
              </p>
              <div className="grid grid-cols-2 gap-3">
                {/* Home Page Circular Card Preview */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-center shadow-xs">
                  <div className="mx-auto h-20 w-20 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                    <img
                      src={workingSrc}
                      alt="Home profile preview"
                      style={previewImgStyle}
                      draggable={false}
                    />
                  </div>
                  <p className="mt-2 truncate text-xs font-bold text-slate-900">
                    {memberName || "Member Name"}
                  </p>
                  <p className="truncate text-[10px] text-slate-500">
                    {memberRole || "Lab Member"}
                  </p>
                  <span className="mt-1 inline-block text-[9px] font-mono uppercase tracking-wider text-rose-700">
                    Home Avatar
                  </span>
                </div>

                {/* Team Page Rounded Card Preview */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                      <img
                        src={workingSrc}
                        alt="Directory card preview"
                        style={previewImgStyle}
                        draggable={false}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {memberName || "Member Name"}
                      </p>
                      <p className="truncate text-[10px] text-rose-800 font-medium">
                        {memberRole || "Lab Member"}
                      </p>
                    </div>
                  </div>
                  <span className="mt-2 inline-block text-[9px] font-mono uppercase tracking-wider text-slate-500">
                    Team Tab Card
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={handleApply}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Check size={14} />
            <span>
              {processing
                ? "Processing..."
                : isNewFile
                  ? "Crop & Upload to Firebase"
                  : "Apply Profile Framing"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
