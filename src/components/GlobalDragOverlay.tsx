import { useEffect, useState, useCallback, useRef } from "react";
import type { DragEvent, ReactNode } from "react";
import { UploadCloud, FileCode2 } from "lucide-react";

interface GlobalDragOverlayProps {
  onFile: (file: File) => void;
  children?: ReactNode;
}

/**
 * 全局拖拽悬浮窗：
 * - 用户拖拽文件进入浏览器任意位置时弹出全屏半透明遮罩
 * - 拖到中央"投放区"松手即可触发 onFile 回调
 * - 拖出窗口或按 Esc 自动关闭
 */
export default function GlobalDragOverlay({ onFile, children }: GlobalDragOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const dragCounter = useRef(0);
  const lastTarget = useRef<EventTarget | null>(null);

  // ---- window 级别监听 dragenter / dragleave / drop ----
  useEffect(() => {
    const hasFiles = (e: DragEvent) => {
      const items = e.dataTransfer?.items;
      if (!items) return false;
      for (let i = 0; i < items.length; i++) {
        if (items[i].kind === "file") return true;
      }
      return false;
    };

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounter.current++;
      lastTarget.current = e.target;
      setIsVisible(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "copy";
      }
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragCounter.current--;
      // 当计数归零或拖出到窗口外
      if (dragCounter.current <= 0) {
        dragCounter.current = 0;
        setIsVisible(false);
        setIsHovering(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounter.current = 0;
      setIsVisible(false);
      setIsHovering(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dragCounter.current = 0;
        setIsVisible(false);
        setIsHovering(false);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleDropZoneDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsVisible(false);
      setIsHovering(false);
      dragCounter.current = 0;
      const file = e.dataTransfer.files?.[0];
      if (file) {
        onFile(file);
      }
    },
    [onFile]
  );

  if (!isVisible) return <>{children}</>;

  return (
    <>
      {children}
      {/* 半透明遮罩 */}
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-gray-900/50 backdrop-blur-sm animate-in fade-in duration-150">
        {/* 中央投放区 */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsHovering(true);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            setIsHovering(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsHovering(false);
          }}
          onDrop={handleDropZoneDrop}
          className={`relative w-[420px] max-w-[80vw] h-[300px] max-h-[60vh] rounded-3xl border-[3px] border-dashed flex flex-col items-center justify-center space-y-5 transition-all duration-200 cursor-pointer ${
            isHovering
              ? "border-orange-400 bg-orange-50/90 scale-105 shadow-2xl shadow-orange-500/20"
              : "border-white/60 bg-white/80 scale-100"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 图标 */}
          <div
            className={`w-20 h-20 rounded-3xl flex items-center justify-center transition-all duration-200 ${
              isHovering
                ? "bg-gradient-to-tr from-orange-500 to-amber-500 text-white scale-110 rotate-3"
                : "bg-orange-100 text-orange-500 scale-100"
            }`}
          >
            {isHovering ? (
              <FileCode2 className="w-10 h-10" strokeWidth={1.8} />
            ) : (
              <UploadCloud className="w-10 h-10" strokeWidth={1.8} />
            )}
          </div>

          {/* 主文案 */}
          <div className="text-center space-y-1.5">
            <h2
              className={`text-xl font-black transition-colors ${
                isHovering ? "text-orange-600" : "text-gray-800"
              }`}
            >
              {isHovering ? "松开即可导入" : "拖拽 HTML 文件到此处"}
            </h2>
            <p className="text-sm font-semibold text-gray-500">
              {isHovering
                ? "即将自动解析并渲染预览"
                : "仅支持 .html / .htm 格式文件"}
            </p>
          </div>

          {/* 底部装饰 */}
          <div className="absolute bottom-5 left-0 right-0 flex items-center justify-center space-x-1.5 text-[11px] font-bold text-gray-400">
            <span className="px-2 py-0.5 rounded-full bg-gray-100">按 Esc 取消</span>
          </div>
        </div>
      </div>
    </>
  );
}
