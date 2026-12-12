import React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export type ToastTone = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  text: string;
  tone: ToastTone;
}

interface ConfirmState {
  open: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: ToastTone;
  inputLabel?: string;
  inputPlaceholder?: string;
  inputValue?: string;
  inputMultiline?: boolean;
}

const toneStyles: Record<ToastTone, { icon: React.ReactNode; chip: string; card: string; iconWrap: string }> = {
  success: {
    icon: <CheckCircle2 className="w-4.5 h-4.5" />,
    chip: "bg-emerald-50 text-emerald-600 border border-emerald-100",
    card: "bg-white/95 border border-emerald-100/70 shadow-[0_12px_34px_rgba(16,185,129,0.10)]",
    iconWrap: "bg-emerald-50 text-emerald-600",
  },
  error: {
    icon: <AlertCircle className="w-4.5 h-4.5" />,
    chip: "bg-red-50 text-red-500 border border-red-100",
    card: "bg-white/95 border border-red-100/70 shadow-[0_12px_34px_rgba(239,68,68,0.10)]",
    iconWrap: "bg-red-50 text-red-500",
  },
  warning: {
    icon: <AlertCircle className="w-4.5 h-4.5" />,
    chip: "bg-orange-50 text-orange-500 border border-orange-100",
    card: "bg-white/95 border border-orange-100/70 shadow-[0_12px_34px_rgba(249,115,22,0.12)]",
    iconWrap: "bg-orange-50 text-orange-500",
  },
  info: {
    icon: <Info className="w-4.5 h-4.5" />,
    chip: "bg-amber-50 text-amber-600 border border-amber-100",
    card: "bg-white/95 border border-amber-100/70 shadow-[0_12px_34px_rgba(245,158,11,0.10)]",
    iconWrap: "bg-amber-50 text-amber-600",
  },
};

export function ToastViewport({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: string) => void }) {
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-24px)] max-w-2xl space-y-3 pointer-events-none">
      {toasts.map((toast) => {
        const style = toneStyles[toast.tone];
        return (
          <div key={toast.id} className={`pointer-events-auto rounded-[22px] px-4 py-3 backdrop-blur-md ${style.card}`}>
            <div className="flex items-start gap-3">
              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${style.iconWrap}`}>
                {style.icon}
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-black tracking-wider uppercase ${style.chip}`}>
                  {toast.tone}
                </div>
                <p className="mt-1.5 text-[13px] leading-5 font-bold text-gray-700 whitespace-pre-line break-words">{toast.text}</p>
              </div>
              <button
                onClick={() => onDismiss(toast.id)}
                className="w-8 h-8 rounded-full bg-gray-50 hover:bg-orange-50 text-gray-400 hover:text-orange-500 transition flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ConfirmDialog({
  state,
  onCancel,
  onConfirm,
  onInputChange,
}: {
  state: ConfirmState;
  onCancel: () => void;
  onConfirm: () => void;
  onInputChange?: (value: string) => void;
}) {
  if (!state.open) return null;
  const tone = state.tone || "warning";
  const style = toneStyles[tone];

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#111]/45 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md rounded-[30px] bg-white border border-orange-100 shadow-[0_24px_90px_rgba(0,0,0,0.15)] p-6">
        <div className="flex items-start gap-3">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${style.iconWrap}`}>
            {style.icon}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-black text-gray-800 tracking-tight">{state.title || "操作确认"}</h3>
            <p className="mt-2 text-sm font-semibold leading-6 text-gray-500 whitespace-pre-line">{state.message}</p>
            {state.inputLabel && (
              <div className="mt-4 space-y-1.5">
                <label className="text-[15px] font-black text-gray-500 uppercase tracking-wider">{state.inputLabel}</label>
                {state.inputMultiline ? (
                  <textarea
                    value={state.inputValue || ""}
                    onChange={(e) => onInputChange?.(e.target.value)}
                    placeholder={state.inputPlaceholder || "请输入内容"}
                    className="w-full min-h-[96px] px-3.5 py-3 bg-gray-50 border border-gray-100 rounded-2xl outline-none text-sm text-gray-700 resize-none"
                  />
                ) : (
                  <input
                    value={state.inputValue || ""}
                    onChange={(e) => onInputChange?.(e.target.value)}
                    placeholder={state.inputPlaceholder || "请输入内容"}
                    className="w-full px-3.5 py-3 bg-gray-50 border border-gray-100 rounded-2xl outline-none text-sm text-gray-700"
                  />
                )}
              </div>
            )}
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            onClick={onCancel}
            className="px-4 py-2.5 rounded-2xl bg-gray-50 hover:bg-gray-100 text-gray-500 font-black text-xs transition"
          >
            {state.cancelText || "取消"}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs shadow-[0_10px_24px_rgba(249,115,22,0.18)] transition"
          >
            {state.confirmText || "确认"}
          </button>
        </div>
      </div>
    </div>
  );
}
