/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { 
  Sparkles, 
  Coins, 
  User as UserIcon, 
  Code, 
  Share2, 
  ShoppingBag, 
  Eye, 
  MousePointerClick, 
  Download, 
  Copy, 
  ExternalLink, 
  ArrowRight, 
  TrendingUp, 
  Tags, 
  Layout, 
  FileCode, 
  ShieldAlert,
  Save,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  PlusCircle,
  HelpCircle,
  LogIn,
  LogOut,
  Smartphone,
  Monitor,
  Maximize2,
  Minimize2,
  Trash2,
  Upload,
  FileUp,
  Folder,
  PanelLeftOpen,
  PanelLeftClose,
  AlertTriangle,
  ShieldCheck,
  Clock3,
  MessageSquareText
} from "lucide-react";
import { User, Work, PointLog, SystemConfig, Referral, Package, AiModelConfig, HtmlSecurityPolicy, ForbiddenWord } from "./types";

type AiChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};
import AuthModal from "./components/AuthModal";
import AdminDashboard from "./components/AdminDashboard";
import PurchaseModal from "./components/PurchaseModal";
import { ToastViewport, ConfirmDialog, ToastMessage } from "./components/TopMessageUI";
import BrandGlyph from "./components/BrandGlyph";
import GlobalDragOverlay from "./components/GlobalDragOverlay";

const AUTH_TOKEN_STORAGE_KEY = "yishan_auth_token";

const DEFAULT_EDITOR_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>默认示例页面</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #fafafc; color: #111827; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .demo-card { max-width: 576px; width: 100%; background: #fff; border: 1px solid #f3f4f6; border-radius: 32px; box-shadow: 0 12px 44px rgba(0,0,0,.04); padding: 32px; text-align: center; }
    .demo-icon { width: 56px; height: 56px; margin: 0 auto 16px; border-radius: 16px; background: #ffedd5; color: #f97316; display: flex; align-items: center; justify-content: center; font-size: 24px; }
    h1 { font-size: 24px; font-weight: 400; letter-spacing: -0.02em; color: #1f2937; margin: 0 0 12px; }
    p { font-size: 14px; color: #6b7280; line-height: 1.7; margin: 0; }
  </style>
</head>
<body>
  <div class="demo-card">
    <div class="demo-icon">✦</div>
    <h1>发布中心默认示例页</h1>
    <p>系统正在加载指定模板内容，你也可以直接粘贴或上传自己的完整 HTML 页面源码。</p>
  </div>
</body>
</html>`;

function getContentReviewMeta(work: Work) {
  const status = work.contentReviewStatus || "approved";
  if (status === "approved") {
    return { label: "访问已开放", tone: "emerald", icon: ShieldCheck };
  }
  if (status === "rejected") {
    return { label: "访问未开放，请提交审核", tone: "red", icon: AlertTriangle };
  }
  if (status === "appealing") {
    return { label: "访问申诉中", tone: "blue", icon: MessageSquareText };
  }
  return { label: "访问审核中", tone: "amber", icon: Clock3 };
}

function PCPreviewThumbnail({ html }: { html: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 300, height: 160 });

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width && entry.contentRect.height) {
          setDimensions({
            width: entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const logicalWidth = 1200;
  const scale = dimensions.width / logicalWidth;
  const iframeHeight = scale > 0 ? dimensions.height / scale : 640;

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-white select-none pointer-events-none">
      <iframe
        title="PC Thumbnail Sandbox"
        srcDoc={html}
        sandbox="allow-scripts"
        scrolling="no"
        style={{
          width: `${logicalWidth}px`,
          height: `${iframeHeight}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          border: "none",
          overflow: "hidden",
          pointerEvents: "none",
        }}
        className="absolute inset-0 select-none pointer-events-none"
      />
    </div>
  );
}

// ====== 轻量路由：Tab <-> URL 二级路径映射 ======
// 仅用于前台主站点子页面分享，零依赖，不引入 react-router
type UserTab = "publish" | "my-works" | "market" | "promotion" | "profile";

const TAB_ROUTES: Array<{ tab: UserTab; path: string }> = [
  { tab: "publish", path: "/" },            // 首页根路径，保持兼容
  { tab: "my-works", path: "/my-works" },
  { tab: "market", path: "/market" },
  { tab: "promotion", path: "/promotion" },
  { tab: "profile", path: "/profile" },
];

// 路径 -> Tab（包含 /publish 别名）
function pathToTab(pathname: string): UserTab {
  const p = (pathname || "/").replace(/\/+$/, "") || "/";
  if (p === "/" || p === "/publish") return "publish";
  const hit = TAB_ROUTES.find((r) => r.path === p);
  return hit ? hit.tab : "publish";
}

// Tab -> 路径（publish 用 / 保证分享根域时仍能直达）
function tabToPath(tab: UserTab): string {
  const hit = TAB_ROUTES.find((r) => r.tab === tab);
  return hit ? hit.path : "/";
}

// 判断当前 URL 是否属于可分享的 Tab 路径（避免与 /w/:slug / /api/* / /uploads/* 冲突）
function isShareableTabPath(pathname: string): boolean {
  const p = (pathname || "/").replace(/\/+$/, "") || "/";
  if (p === "/" || p === "/publish") return true;
  return TAB_ROUTES.some((r) => r.path === p);
}

export default function App() {
  const initialUrlParams = new URLSearchParams(window.location.search);
  const initialReferrerCode = initialUrlParams.get("ref") || "";
  // 首次加载根据 URL 路径决定初始 Tab（如果是 /w/:slug / /api/* 等非 Tab 路径则降级为 publish）
  const initialTab: UserTab = isShareableTabPath(window.location.pathname)
    ? pathToTab(window.location.pathname)
    : "publish";

  // Authentication State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [openingExternalUrl, setOpeningExternalUrl] = useState(false);
  const [confirmState, setConfirmState] = useState<{ open: boolean; title?: string; message: string; confirmText?: string; cancelText?: string; tone?: "success" | "error" | "info" | "warning"; inputLabel?: string; inputPlaceholder?: string; inputValue?: string; inputMultiline?: boolean; onConfirm?: () => void; onInputChange?: (value: string) => void; }>({ open: false, message: "" });

  // Synchronized mock database from backend
  const [dbState, setDbState] = useState<{
    users: User[];
    works: Work[];
    pointLogs: PointLog[];
    config: SystemConfig;
    referrals: Referral[];
    aiModels?: AiModelConfig[];
    htmlSecurityPolicy?: HtmlSecurityPolicy;
    forbiddenWords?: ForbiddenWord[];
  } | null>(null);

  // Navigation within the user terminal
  const [activeUserTab, setActiveUserTab] = useState<UserTab>(initialTab);
  const [showAuthModal, setShowAuthModal] = useState(!!initialReferrerCode);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">(initialReferrerCode ? "register" : "login");
  const [pendingReferrerCode, setPendingReferrerCode] = useState(initialReferrerCode);
  const currentUserIdRef = useRef<string | null>(null);

  // ====== 同步 URL 二级路径 ======
  // 1) 包装 setActiveUserTab：切换 Tab 时同步 pushState，使 URL 可分享
  const navigateToTab = useCallback((tab: UserTab, opts?: { replace?: boolean }) => {
    setActiveUserTab(tab);
    const targetPath = tabToPath(tab);
    const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
    if (currentPath !== targetPath) {
      const url = targetPath + window.location.search + window.location.hash;
      if (opts?.replace) {
        window.history.replaceState({ tab }, "", url);
      } else {
        window.history.pushState({ tab }, "", url);
      }
    }
  }, []);

  // 2) 监听浏览器前进/后退：把 URL 变化反向同步到 Tab
  useEffect(() => {
    const onPopState = () => {
      if (isShareableTabPath(window.location.pathname)) {
        setActiveUserTab(pathToTab(window.location.pathname));
      }
    };
    window.addEventListener("popstate", onPopState);
    // 首次加载若处于非根 Tab 路径，replaceState 占位一次，让后退按钮可回到首页
    if (initialTab !== "publish" && isShareableTabPath(window.location.pathname)) {
      window.history.replaceState({ tab: initialTab }, "", window.location.href);
    }
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load backend database state
  const fetchDatabaseState = async () => {
    try {
      const res = await authedFetch("/api/db/get-all");
      if (res.ok) {
        const data = await res.json();
        setDbState(data);
        
        const uid = currentUserIdRef.current;
        if (uid) {
          const updatedUser = data.users.find((u: User) => u.id === uid);
          if (updatedUser) {
            setCurrentUser(prev => {
              // Only update if the reference data actually changed to avoid re-render loops
              if (prev && prev.id === updatedUser.id && prev.points === updatedUser.points && prev.username === updatedUser.username && prev.isPremium === updatedUser.isPremium) {
                return prev;
              }
              return updatedUser;
            });
          }
        }
      }
    } catch (err) {
      console.error("Error reading database state:", err);
    }
  };

  const restoreSession = async () => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) {
      setAuthReady(true);
      return;
    }

    try {
      const res = await fetch("/api/auth/me", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      const data = await res.json();
      setCurrentUser(data.user);
      currentUserIdRef.current = data.user?.id || null;
    } catch (error) {
      console.error("restore session failed", error);
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      setCurrentUser(null);
      currentUserIdRef.current = null;
    } finally {
      setAuthReady(true);
    }
  };

  const showToast = (text: string, tone: "success" | "error" | "info" | "warning" = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const openExternalWithBrandLoading = (url: string) => {
    if (!url) return;
    setOpeningExternalUrl(true);
    const loadingHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>一闪·灵光正在打开作品</title><style>html,body{margin:0;width:100%;height:100%;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#fff7ed;color:#111827}.wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 35%,rgba(251,146,60,.18),transparent 34%),linear-gradient(135deg,#fff 0%,#fff7ed 100%)}.card{width:min(360px,calc(100% - 48px));border:1px solid rgba(251,146,60,.18);border-radius:30px;background:rgba(255,255,255,.92);box-shadow:0 24px 90px rgba(249,115,22,.18);padding:34px 26px;text-align:center}.loader{width:58px;height:58px;border-radius:999px;border:4px solid #ffedd5;border-top-color:#f97316;border-right-color:#f59e0b;animation:spin .85s linear infinite;margin:0 auto 18px}.title{font-size:18px;font-weight:900;letter-spacing:-.02em}.sub{margin-top:8px;color:#9ca3af;font-size:13px;font-weight:600}@keyframes spin{to{transform:rotate(360deg)}}</style></head><body><div class="wrap"><div class="card"><div class="loader"></div><div class="title">一闪·灵光提供技术支持</div><div class="sub">正在安全打开作品外链...</div></div></div><script>setTimeout(function(){location.replace(${JSON.stringify(url)});},500);<\/script></body></html>`;
    const targetWindow = window.open("about:blank", "_blank");
    if (targetWindow) {
      targetWindow.document.open();
      targetWindow.document.write(loadingHtml);
      targetWindow.document.close();
    } else {
      window.setTimeout(() => window.open(url, "_blank"), 500);
    }
    window.setTimeout(() => setOpeningExternalUrl(false), 500);
  };

  const showConfirm = (options: { title?: string; message: string; confirmText?: string; cancelText?: string; tone?: "success" | "error" | "info" | "warning"; inputLabel?: string; inputPlaceholder?: string; inputValue?: string; inputMultiline?: boolean; onInputChange?: (value: string) => void; onConfirm: () => void; }) => {
    setConfirmState({ open: true, ...options });
  };

  const closeConfirm = () => {
    setConfirmState({ open: false, message: "" });
  };

  const clearAuthSession = () => {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    currentUserIdRef.current = null;
    setCurrentUser(null);
    setShowAdminPanel(false);
    navigateToTab("publish", { replace: true });
  };

  const authedFetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    const headers = new Headers(init.headers || {});
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch(input, { ...init, headers });
    if (response.status === 401) {
      clearAuthSession();
    }
    return response;
  };

  useEffect(() => {
    restoreSession();
  }, []);

  useEffect(() => {
    if (authReady) {
      fetchDatabaseState();
    }
  }, [currentUser, authReady]);

  const openLoginModal = () => {
    setAuthModalMode("login");
    setShowAuthModal(true);
  };

  const openRegisterModalWithRef = (referrerCode = "") => {
    setPendingReferrerCode(referrerCode);
    setAuthModalMode("register");
    setShowAuthModal(true);
  };

  const handleLoginSuccess = (user: User, token?: string) => {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    }
    currentUserIdRef.current = user.id;
    setCurrentUser(user);
    fetchDatabaseState();
  };

  const handleLogout = async () => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (error) {
        console.error("logout request failed", error);
      }
    }
    clearAuthSession();
  };

  const buildReferralUrl = (referrerCode: string) => `${window.location.origin}?ref=${encodeURIComponent(referrerCode)}`;

  if (!authReady) {
    return <div className="min-h-screen bg-[#fafafc] text-gray-900" />;
  }

  return (
    <div className="min-h-screen bg-[#fafafc] text-gray-900 select-none">
      {openingExternalUrl && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-white/82 backdrop-blur-md">
          <div className="rounded-[28px] border border-orange-100 bg-white/95 px-8 py-7 shadow-[0_24px_90px_rgba(249,115,22,0.18)] flex flex-col items-center gap-4">
            <div className="relative w-14 h-14 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-orange-100" />
              <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-orange-500 border-r-amber-400 animate-spin" />
              <BrandGlyph className="w-7 h-7 text-orange-500" />
            </div>
            <div className="text-center">
              <div className="text-[15px] font-black text-gray-900 tracking-tight">一闪·灵光提供技术支持</div>
              <div className="mt-1 text-[12px] font-medium text-gray-400">正在安全打开作品外链...</div>
            </div>
          </div>
        </div>
      )}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      <ConfirmDialog
        state={confirmState}
        onCancel={closeConfirm}
        onInputChange={(value) => confirmState.onInputChange?.(value)}
        onConfirm={() => {
          const handler = confirmState.onConfirm;
          closeConfirm();
          handler?.();
        }}
      />
      {showAdminPanel && currentUser && currentUser.isAdmin && dbState ? (
        <div>
          <div className="bg-[#111] text-white py-3 px-6 text-xs flex justify-between items-center select-none">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span className="font-medium tracking-widest text-[#999]">ADMIN SYSTEM MONITOR</span>
            </div>
            <button 
              onClick={() => setShowAdminPanel(false)}
              className="px-3 py-1 bg-orange-500 hover:bg-orange-600 rounded-full font-medium text-[13px] transition"
            >
              返回用户中心视图
            </button>
          </div>
          <AdminDashboard 
            db={dbState} 
            onRefresh={fetchDatabaseState} 
            onLogout={handleLogout} 
            authedFetch={authedFetch}
            showToast={showToast}
            showConfirm={showConfirm}
          />
        </div>
      ) : (
        <React.Fragment key={currentUser ? currentUser.id : "guest"}>
          <UserTerminal 
            currentUser={currentUser}
            db={dbState}
            onRefresh={fetchDatabaseState}
            onLogout={handleLogout}
            authedFetch={authedFetch}
            showToast={showToast}
            setCurrentUser={setCurrentUser}
            showConfirm={showConfirm}
            activeTab={activeUserTab}
            setActiveTab={navigateToTab}
            onToggleAdmin={() => setShowAdminPanel(true)}
            onTriggerLogin={openLoginModal}
            openExternalWithBrandLoading={openExternalWithBrandLoading}
          />
        </React.Fragment>
      )}

      {showAuthModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
          <div className="w-[95%] max-w-md sm:max-w-2xl bg-white rounded-[24px] sm:rounded-[32px] shadow-2xl relative animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[calc(100vh-40px)]">
            <button 
              onClick={() => setShowAuthModal(false)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 text-gray-400 hover:text-gray-650 font-medium text-[14px] sm:text-[16px] p-2 hover:bg-gray-100 rounded-full z-50 transition flex items-center justify-center w-8 h-8"
              title="关闭"
            >
              ✕
            </button>
            <div className="overflow-y-auto flex-1 p-0.5">
              <AuthModal 
                onLoginSuccess={(user, token) => {
                  handleLoginSuccess(user, token);
                  setShowAuthModal(false);
                  setPendingReferrerCode("");
                  setAuthModalMode("login");
                }}
                isFullPage={false}
                defaultMode={authModalMode}
                initialReferrerCode={pendingReferrerCode}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------- USER TERMINAL VIEW ----------------------

interface UserTerminalProps {
  currentUser: User | null;
  db: {
    users: User[];
    works: Work[];
    pointLogs: PointLog[];
    config: SystemConfig;
    referrals: Referral[];
    packages?: Package[];
    aiModels?: AiModelConfig[];
    htmlSecurityPolicy?: HtmlSecurityPolicy;
    forbiddenWords?: ForbiddenWord[];
  } | null;
  onRefresh: () => void;
  onLogout: () => void;
  authedFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  showToast: (text: string, tone?: "success" | "error" | "info" | "warning") => void;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  showConfirm: (options: { title?: string; message: string; confirmText?: string; cancelText?: string; tone?: "success" | "error" | "info" | "warning"; inputLabel?: string; inputPlaceholder?: string; inputValue?: string; inputMultiline?: boolean; onInputChange?: (value: string) => void; onConfirm: () => void; }) => void;
  activeTab: "publish" | "my-works" | "market" | "promotion" | "profile";
  // 支持可选第二参数 { replace?: boolean }：是否用 replaceState（避免污染历史）
  setActiveTab: (tab: "publish" | "my-works" | "market" | "promotion" | "profile", opts?: { replace?: boolean }) => void;
  onToggleAdmin: () => void;
  onTriggerLogin: () => void;
  openExternalWithBrandLoading: (url: string) => void;
}

function UserTerminal({ 
  currentUser, 
  db, 
  onRefresh, 
  onLogout, 
  authedFetch,
  showToast,
  setCurrentUser,
  showConfirm,
  activeTab, 
  setActiveTab,
  onToggleAdmin,
  onTriggerLogin,
  openExternalWithBrandLoading
}: UserTerminalProps) {

  const [showAuthWarningTooltip, setShowAuthWarningTooltip] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);

  const triggerGuestAuthRedirect = () => {
    setShowAuthWarningTooltip(true);
    setTimeout(() => {
      setShowAuthWarningTooltip(false);
      onTriggerLogin();
    }, 1800);
  };

  // Global defaults if DB is loading
  const config = db?.config || {
    initialPoints: 100,
    pageGenPointsCost: 20,
    imageGenPointsCost: 15,
    inviteRewardPoints: 30,
    publishWorkRewardPoints: 0,
    submitTemplateReviewCost: 0,
    templateApprovedRewardPoints: 5,
    marketTemplateUseCost: 0,
    categories: ["智能硬件", "企业服务", "餐饮美食", "创意广告", "其他"],
    aiProviderName: "DeepSeek",
    aiProtocol: "openai",
    aiBaseUrl: "https://api.deepseek.com/anthropic",
    aiModel: "deepseek-v4-flash",
    aiApiKeyConfigured: true,
    aiApiKeyMasked: "已配置",
    aiGlobalPrompt: "平台全局合规要求：禁止生成违法违规、诈骗博彩、色情低俗、黑灰产、侵犯隐私和恶意引流内容。"
  };
  const htmlSecurityPolicy = db?.htmlSecurityPolicy || {
    isEnabled: true,
    activeMode: "strict" as const,
    strictRules: [],
    looseRules: [],
  };

  // --- 1. PUBLISH TAB STATE VARIABLES ---
  const [publishMode, setPublishMode] = useState<"paste-upload" | "conversational">("paste-upload");
  const [promptInput, setPromptInput] = useState("");
  const [aiDraftId, setAiDraftId] = useState(() => `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const aiModels = (db?.aiModels || []).filter((model) => model.isEnabled);
  const defaultAiModel = aiModels.find((model) => model.isDefault) || aiModels[0];
  const [selectedAiModelId, setSelectedAiModelId] = useState<string>("");
  const selectedAiModel = aiModels.find((model) => model.id === selectedAiModelId) || defaultAiModel;
  const selectedAiCost = selectedAiModel?.pointsCost ?? config.pageGenPointsCost;
  const hasUsableAiModel = !!selectedAiModel && !!selectedAiModel.apiKeyConfigured;

  useEffect(() => {
    if (!selectedAiModelId && defaultAiModel?.id) {
      setSelectedAiModelId(defaultAiModel.id);
    }
  }, [defaultAiModel?.id, selectedAiModelId]);

  const [aiChatMessages, setAiChatMessages] = useState<AiChatMessage[]>([
    {
      id: "ai-welcome",
      role: "assistant",
      content: "你好，我是一闪·灵光建站助手。告诉我你要做什么网页，我会生成完整 HTML 并自动填充到右侧安全沙箱预览。",
    },
  ]);
  const [rawHtmlText, setRawHtmlText] = useState(DEFAULT_EDITOR_HTML);
  const [loadedDefaultTemplate, setLoadedDefaultTemplate] = useState(false);
  const [userHasEditedHtml, setUserHasEditedHtml] = useState(false);
  const [workTitle, setWorkTitle] = useState("未命名新项目宣传页");
  const [workCategory, setWorkCategory] = useState("智能硬件");
  const [workDesc, setWorkDesc] = useState("内置高颜值圆角 iOS 移动和网页端双自适应排版宣传页。");
  const [bgInput, setBgInput] = useState("#f5f5f7");
  const [editingWork, setEditingWork] = useState<Work | null>(null);
  const [bgPromptText, setBgPromptText] = useState("");
  const [selectedHtmlFileName, setSelectedHtmlFileName] = useState("");
  const [isHtmlDragActive, setIsHtmlDragActive] = useState(false);
  const handleGlobalDragFile = (file: File) => {
    if (activeTab !== "publish") {
      setActiveTab("publish");
      setPublishMode("paste-upload");
    }
    handleDropHtmlFile(file);
  };

  // --- NEW: FOLDER/CATEGORY STATE ---
  const [newFolderName, setNewFolderName] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null); // null means "All"
  const [folderProcessing, setFolderProcessing] = useState(false);
  const [isCategorySidebarOpen, setIsCategorySidebarOpen] = useState(false);
  
  // Generation visual states
  const [generatingPage, setGeneratingPage] = useState(false);
  // SSE 流式生成进度：null=未开始, 数字=已接收字节数, "finalizing"=流结束校验中
  const [streamProgress, setStreamProgress] = useState<number | "finalizing" | null>(null);
  // 流式生成的实时 HTML 文本累加：用于生成中渐进渲染 iframe + 聊天气泡中两行代码预览
  const [streamingHtmlText, setStreamingHtmlText] = useState("");
  // 流式代码末尾两行快照：避免每次 setState 触发重型 split 计算
  const [streamingCodeTail, setStreamingCodeTail] = useState<string>("");
  // 流式 HTML 累加 ref（避免 React 18 strict mode 下 setState updater 跑两次）
  const streamingHtmlAccumRef = useRef("");
  // ★ 后台任务 ID：用于断点续传（刷新/关闭后恢复）。持久化到 localStorage
  const [activeTaskId, setActiveTaskId] = useState<string>("");
  const ACTIVE_TASK_STORAGE_KEY = "ys_active_generation_task";
  // 轮播提示词索引：generatingPage 期间每 3.5s 切换
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [generatingImage, setGeneratingImage] = useState(false);

  // ====== 生成中提示词轮播：按阶段分组 ======
  // 每组对应 streamProgress 的不同状态，让用户在不同阶段看到相关的趣味提示
  const GENERATION_CAROUSEL_GROUPS: Record<"connecting" | "streaming" | "finalizing", string[]> = {
    connecting: [
      "📡 正在连接大模型推理服务…",
      "🧠 正在唤醒 AI 灵感引擎…",
      "✨ 正在准备创作上下文…",
      "🎨 正在调取设计美学参数…",
      "⚡ 正在为你的想法注入魔法…",
    ],
    streaming: [
      "🪄 灵感涌现中，AI 正在编织 HTML 结构…",
      "🌈 色彩与排版正在精心调配…",
      "📱 移动端与 PC 端双自适应布局生成中…",
      "💼 正在植入 iOS 风格圆角与阴影细节…",
      "🎬 交互细节正在逐一打磨…",
      "🚀 文案与视觉正在深度融合…",
      "🍇 橙色灵感曲线绘制中…",
      "🎯 你的需求正在被精确理解与呈现…",
      "💡 每一行代码都经过深思熟虑…",
      "🧩 模块化组件正在有序组装…",
    ],
    finalizing: [
      "🔒 正在执行 HTML 安全校验…",
      "💎 正在润色最终视觉效果…",
      "✅ 正在结算积分与写入创作历史…",
      "📦 正在打包完整可预览的作品…",
      "🌟 即将完成，准备填充到沙箱…",
    ],
  };

  // 根据当前进度选择对应组别的提示词数组
  const currentCarouselGroup: keyof typeof GENERATION_CAROUSEL_GROUPS = streamProgress === null
    ? "connecting"
    : streamProgress === "finalizing"
    ? "finalizing"
    : "streaming";

  // 轮播 effect：generatingPage 期间，根据当前阶段切换文案
  useEffect(() => {
    if (!generatingPage) {
      setCarouselIndex(0);
      return;
    }
    const messages = GENERATION_CAROUSEL_GROUPS[currentCarouselGroup];
    setCarouselIndex(0);
    const timer = setInterval(() => {
      setCarouselIndex((prev) => (prev + 1) % messages.length);
    }, 3500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generatingPage, currentCarouselGroup]);

  const currentCarouselText = GENERATION_CAROUSEL_GROUPS[currentCarouselGroup][carouselIndex] || "";
  const [savingWork, setSavingWork] = useState(false);

  const validateHtmlDocument = (htmlText: string) => {
    const content = htmlText.trim();
    if (!content) {
      return { valid: false, message: "HTML 内容不能为空，请输入完整页面源码。" };
    }

    const checks = [
      { test: /<!doctype\s+html>/i, message: "缺少 `<!DOCTYPE html>` 声明，请输入完整规范的 HTML 文档。" },
      { test: /<html[\s>]/i, message: "缺少 `<html>` 根节点。" },
      { test: /<head[\s>]/i, message: "缺少 `<head>` 结构。" },
      { test: /<body[\s>]/i, message: "缺少 `<body>` 结构。" },
      { test: /<\/html>/i, message: "缺少 `</html>` 结束标签。" },
      { test: /<\/body>/i, message: "缺少 `</body>` 结束标签。" },
    ];

    for (const item of checks) {
      if (!item.test.test(content)) {
        return { valid: false, message: item.message };
      }
    }

    if (content.length > 180000) {
      return { valid: false, message: "HTML 内容过大，请控制在 180KB 以内。" };
    }

    const activeRules = !htmlSecurityPolicy.isEnabled || htmlSecurityPolicy.activeMode === "off"
      ? []
      : htmlSecurityPolicy.activeMode === "loose"
        ? htmlSecurityPolicy.looseRules
        : htmlSecurityPolicy.strictRules;

    for (const rule of activeRules.filter((item) => item.enabled !== false && item.pattern?.trim())) {
      try {
        if (new RegExp(rule.pattern, "i").test(content)) {
          return { valid: false, message: rule.message || `检测到禁止代码规则：${rule.label}` };
        }
      } catch (error) {
        console.warn("Invalid html security rule ignored", rule.id, error);
      }
    }

    return { valid: true, message: "ok" };
  };

  const applyHtmlContent = (text: string, sourceName?: string) => {
    const validation = validateHtmlDocument(text);
    if (!validation.valid) {
      showToast(validation.message, "error");
      return false;
    }
    setRawHtmlText(text);
    setUserHasEditedHtml(true);
    const matchTitle = text.match(/<title>([^<]+)<\/title>/i);
    if (matchTitle && matchTitle[1]) {
      setWorkTitle(matchTitle[1].trim());
    } else if (sourceName) {
      setWorkTitle(sourceName.replace(".html", "").replace(".htm", ""));
    }
    if (sourceName) {
      setSelectedHtmlFileName(sourceName);
    }
    return true;
  };

  // File upload reader handler
  const handleHtmlFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".html") && !file.name.endsWith(".htm")) {
      showToast("❌ 只支持添加 .html 后缀的网页文件！", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text && applyHtmlContent(text, file.name)) {
        showToast(`📂 成功导入本地网页源码：${file.name}！可以在右侧沙箱实时观察渲染。`, "success");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleDropHtmlFile = (file: File) => {
    if (!file.name.endsWith(".html") && !file.name.endsWith(".htm")) {
      showToast("❌ 拖入失败：仅支持 HTML 文件。", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text && applyHtmlContent(text, file.name)) {
        showToast(`📂 已通过拖拽导入文件：${file.name}`, "success");
      }
    };
    reader.readAsText(file);
  };

  const handleUnlockConversational = () => {
    if (!currentUser) {
      triggerGuestAuthRedirect();
      return;
    }
    const cost = 100;
    if (currentUser.points < cost) {
      showToast(`❌ 您的账户积分余额不足！解锁大模型 AI 智能对话建站需要 ${cost} 积分，您目前仅有 ${currentUser.points} 积分。\n\n💡 提示：前往“推广赚积分”页面发布个人专属推广码，新用户用码注册即刻到账福利积分！`, "warning");
      return;
    }
    showConfirm({
      title: "确认解锁",
      message: `✨ 确认立即使用积分兑换解锁【与大模型对话自动生成 HTML 代码】尊享创作者套餐？\n\n系统将扣减您 ${cost} 积分。该模式支持多轮对话、高级模板、专属AI绘图底图。`,
      confirmText: "确认解锁",
      cancelText: "再想想",
      tone: "warning",
      onConfirm: () => {
        authedFetch("/api/points/deduct-upgrade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: currentUser.id, cost })
        })
        .then(async (res) => {
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "解锁失败");
          }
          onRefresh();
          showToast("🎉 恭喜！尊享大模型 AI 智绘对话生成工作台已解锁成功，现在开始您的高效创作旅程吧！", "success");
        })
        .catch((err) => {
          showToast("❌ 升级扣点异常: " + err.message, "error");
        });
      },
    });
  };

  // Preview options
  const [previewDevice, setPreviewDevice] = useState<"web" | "mobile">("mobile");
  const [previewPaneTab, setPreviewPaneTab] = useState<"preview" | "code">("preview");
  const [draftFullscreen, setDraftFullscreen] = useState(false);
  const [previewHoverHint, setPreviewHoverHint] = useState(false);
  const [previewContainerSize, setPreviewContainerSize] = useState({ width: 700, height: 500 });
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const pasteFallbackRef = useRef<HTMLTextAreaElement | null>(null);

  const previewContainerRef = useCallback((node: HTMLDivElement | null) => {
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
    if (node) {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setPreviewContainerSize({
            width: entry.contentRect.width || 700,
            height: entry.contentRect.height || 500,
          });
        }
      });
      observer.observe(node);
      resizeObserverRef.current = observer;
    }
  }, []);

  // Filter Categories
  const categories = db?.config?.categories || ["产品展示", "个人博客", "活动推广", "智能硬件", "企业服务", "餐饮美食", "其他"];

  // --- 2. WORK PREVIEW STATE MODAL ---
  const [viewingWork, setViewingWork] = useState<Work | null>(null);
  const [previewModalDevice, setPreviewModalDevice] = useState<"web" | "mobile">("mobile");

  // --- 3. MARKET TAB FILTERS ---
  const [marketCategoryFilter, setMarketCategoryFilter] = useState("全部产品");
  const [marketSearchText, setMarketSearchText] = useState("");

  // --- 4. PROFILE TAB STATE ---
  const [editEmail, setEditEmail] = useState(currentUser?.email || "");
  const [editPassword, setEditPassword] = useState("");
  const [editAvatar, setEditAvatar] = useState(currentUser?.avatar || "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState("");

  useEffect(() => {
    if (currentUser) {
      setEditEmail(currentUser.email);
      setEditAvatar(currentUser.avatar);
    }
  }, [currentUser]);

  // Anti-debug / devtools protection for main app (skipped for LAN dev access)
  const [devAccess, setDevAccess] = useState(false);
  useEffect(() => {
    fetch("/api/dev-access").then(r => r.json()).then(d => setDevAccess(!!d.devAccess)).catch(() => {});
  }, []);
  useEffect(() => {
    if (devAccess) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.keyCode === 123 ||
        (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 67)) ||
        (e.ctrlKey && e.keyCode === 85)
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    const devtoolsCheck = setInterval(() => {
      const w = window.outerWidth - window.innerWidth > 200;
      const h = window.outerHeight - window.innerHeight > 300;
      if (w || h) {
        document.body.innerHTML = "";
        window.location.href = "about:blank";
      }
    }, 3000);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("contextmenu", handleContextMenu);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("contextmenu", handleContextMenu);
      clearInterval(devtoolsCheck);
    };
  }, [devAccess]);

  useEffect(() => {
    if (loadedDefaultTemplate || userHasEditedHtml) return;
    const loadDefaultTemplate = async () => {
      try {
        const res = await fetch('/api/db/get-all');
        if (!res.ok) return;
        const data = await res.json();
        const tpl = data?.db?.works?.find((w: any) => w.shareSlug === '6f6ni8' || w.id === '6f6ni8');
        if (!tpl?.html) return;
        const html = tpl.html;
        const validation = validateHtmlDocument(html);
        if (!validation.valid) return;
        setRawHtmlText(html);
        const matchTitle = html.match(/<title>([^<]+)<\/title>/i);
        if (matchTitle && matchTitle[1]) {
          setWorkTitle(matchTitle[1].trim());
        }
        setLoadedDefaultTemplate(true);
      } catch (error) {
        console.error('load default template failed', error);
      }
    };
    loadDefaultTemplate();
  }, [loadedDefaultTemplate, userHasEditedHtml]);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) {
      showToast("仅支持 PNG/JPG/WEBP/GIF 图片上传。", "warning");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast("头像图片不能超过 2MB。", "warning");
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("avatar", file);
      const res = await authedFetch("/api/auth/upload-avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "头像上传失败");
      }
      setEditAvatar(data.avatar);
      onRefresh();
      setProfileSuccessMsg("🎉 头像已上传并立即生效！");
      showToast("头像上传成功！", "success");
    } catch (err: any) {
      showToast(err.message || "头像上传失败", "error");
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  // Prompt helpers
  const applyPresetPrompt = (txt: string) => {
    setPromptInput(txt);
  };

  // --- API HANDLERS ---

  // Handle conversational page generation with OpenAI-compatible backend (SSE 流式版本)
  const handleGeneratePage = async () => {
    if (!currentUser) {
      triggerGuestAuthRedirect();
      return;
    }

    const prompt = promptInput.trim();
    if (!prompt) {
      showToast("请输入对建站页面的具体功能或样式排版描述！", "warning");
      return;
    }

    if (prompt.length > 4000) {
      showToast("单次对话内容过长，请控制在 4000 字以内。", "warning");
      return;
    }

    if (!hasUsableAiModel) {
      showToast("后台尚未配置可用大模型或 API Key，请先让管理员在系统参数中配置。", "warning");
      return;
    }

    if (currentUser.points < selectedAiCost) {
      showToast(`积分余额不足！当前模型【${selectedAiModel?.displayName || "大模型"}】每次生成消耗 ${selectedAiCost} 积分，您目前仅有 ${currentUser.points} 积分。您可以到推广赚积分栏目获取免费返现额度！`, "warning");
      return;
    }

    const userMessage: AiChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: prompt,
    };
    const nextMessages = [...aiChatMessages, userMessage].slice(-10);
    setAiChatMessages(nextMessages);
    setPromptInput("");
    setGeneratingPage(true);
    setStreamProgress(0);
    // 清空流式 HTML 累加器
    streamingHtmlAccumRef.current = "";
    setStreamingHtmlText("");
    setStreamingCodeTail("");

    // 提取 token：authedFetch 不适合流式，需要手动 fetch + token
    const authToken = localStorage.getItem("yishan_auth_token") || "";
    const abortController = new AbortController();
    pageGenAbortRef.current = abortController;
    try {
      const res = await fetch("/api/generate-page-stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${authToken}`,
          "Accept": "text/event-stream",
        },
        body: JSON.stringify({
          prompt,
          userId: currentUser.id,
          themeColors: "orange",
          aiModelId: selectedAiModel?.id,
          draftId: aiDraftId,
          workId: editingWork?.id,
          workTitle: editingWork?.title || workTitle,
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
          currentHtml: rawHtmlText,
        }),
        signal: abortController.signal,
      });

      // 防 HTML 兜底：网关超时/进程崩溃时可能返回 HTML 错误页
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("text/event-stream")) {
        if (res.status === 504 || res.status === 502) {
          throw new Error("大模型生成超时，服务端已断开连接（网关 502/504）。请稍后重试或缩短需求描述。");
        }
        // 非 SSE 响应，尝试读 body 给出更准确错误
        const text = await res.text().catch(() => "");
        throw new Error(text.slice(0, 200) || `服务异常响应（HTTP ${res.status}，非 SSE 流）。可能网关拦截或服务进程重启中。`);
      }
      if (!res.ok) {
        // 即使是 SSE 也可能在首个事件里告知错误，这里兜底先检查 HTTP 状态
        if (res.status >= 400) {
          throw new Error(`服务异常响应（HTTP ${res.status}）。请稍后重试。`);
        }
      }
      if (!res.body) {
        throw new Error("服务端未返回流式响应体，请稍后重试。");
      }

      // ====== 解析 SSE 事件流 ======
      // SSE 帧格式：event: xxx\ndata: {json}\n\n
      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let finalData: any = null;
      let streamError: string | null = null;
      let meta: any = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // 按空行分割 SSE 帧
        let frameEnd: number;
        while ((frameEnd = buffer.indexOf("\n\n")) >= 0) {
          const frame = buffer.slice(0, frameEnd);
          buffer = buffer.slice(frameEnd + 2);
          // 解析帧
          let event = "message";
          let data = "";
          for (const line of frame.split("\n")) {
            if (line.startsWith("event:")) event = line.slice(6).trim();
            else if (line.startsWith("data:")) data += line.slice(5).trim();
          }
          if (!data) continue;
          let payload: any;
          try { payload = JSON.parse(data); } catch { continue; }

          if (event === "meta") {
            meta = payload;
          } else if (event === "task-started") {
            // ★ 服务端分配的 taskId：持久化到 localStorage，刷新后可恢复
            const tid: string = String(payload.taskId || "");
            if (tid) {
              setActiveTaskId(tid);
              try { localStorage.setItem(ACTIVE_TASK_STORAGE_KEY, JSON.stringify({ taskId: tid, prompt: payload.prompt || "", draftId: payload.draftId || "", startedAt: payload.startedAt || Date.now() })); } catch { /* ignore */ }
            }
          } else if (event === "delta-replay") {
            // ★ 重连续订时回放的累计 HTML：一次性设置，覆盖 ref 和 state
            const replayText: string = payload.text || "";
            const replayBytes: number = typeof payload.bytes === "number" ? payload.bytes : 0;
            if (replayText) {
              streamingHtmlAccumRef.current = replayText;
              setStreamingHtmlText(replayText);
              const tail = replayText.length > 240 ? replayText.slice(-240) : replayText;
              setStreamingCodeTail(tail);
            }
            if (replayBytes > 0) setStreamProgress(replayBytes);
          } else if (event === "cancelled") {
            streamError = "已取消生成";
            break;
          } else if (event === "delta") {
            // 流式 token：累加到 streamingHtmlText，并抽取末尾两行用于气泡代码预览
            const text: string = payload.text || "";
            const totalBytes: number = typeof payload.bytes === "number" ? payload.bytes : 0;
            if (text) {
              // 用 ref 避免嵌套 setState（React 18 strict mode 下 updater 会跑两次）
              streamingHtmlAccumRef.current += text;
              const next = streamingHtmlAccumRef.current;
              // 强制触发渲染
              setStreamingHtmlText(next);
              // 取末尾 240 字符
              const tail = next.length > 240 ? next.slice(-240) : next;
              setStreamingCodeTail(tail);
            }
            if (totalBytes > 0) {
              setStreamProgress(totalBytes);
            }
          } else if (event === "progress") {
            // 流式进度：bytes
            if (typeof payload.bytes === "number") {
              setStreamProgress(payload.bytes);
            }
          } else if (event === "done") {
            finalData = payload;
            setStreamProgress("finalizing");
            // ★ 收到终态事件立即退出读循环，不依赖连接关闭（服务端/代理异常时防挂起）
            break;
          } else if (event === "error") {
            streamError = payload.error || "服务端流式生成失败";
            break;
          }
        }
        if (streamError) break;
      }

      if (streamError) {
        throw new Error(streamError);
      }

      if (!finalData || !finalData.html) {
        throw new Error("大模型未返回有效 HTML，请稍后重试。");
      }

      if (!applyHtmlContent(finalData.html, "AI 对话生成.html")) {
        throw new Error("大模型返回内容未通过前端安全校验，已阻止填充预览。请换一种描述重试。");
      }
      const assistantContent = finalData.assistantMessage || `已由 ${finalData.providerName || meta?.providerName || selectedAiModel?.providerName || config.aiProviderName || "大模型"} / ${finalData.model || meta?.model || selectedAiModel?.modelName || "默认模型"} 生成完整 HTML，并自动填充到右侧沙箱。`;
      setAiChatMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: assistantContent,
        },
      ].slice(-12));
      setWorkTitle(prompt.substring(0, 15) + " AI 推广页");
      setWorkDesc(`基于AI对话生成，针对需求: "${prompt.substring(0, 30)}${prompt.length > 30 ? "..." : ""}" 的自适应网页。`);
      
      // Select preset categories matching keyword
      const kw = prompt.toLowerCase();
      if (kw.includes("硬件") || kw.includes("手表") || kw.includes("手机") || kw.includes("产品")) {
        setWorkCategory("智能硬件");
      } else if (kw.includes("协同") || kw.includes("saas") || kw.includes("管理") || kw.includes("服务")) {
        setWorkCategory("企业服务");
      } else if (kw.includes("美食") || kw.includes("咖啡") || kw.includes("餐饮") || kw.includes("菜单")) {
        setWorkCategory("餐饮美食");
      } else {
        setWorkCategory("创意广告");
      }

      onRefresh(); // deduct point is tracked online
      showToast(`✨ 页面已生成并填充到右侧安全沙箱！模型：${finalData.model || meta?.model || selectedAiModel?.modelName || "默认"}，已扣减 ${finalData.pointsCost ?? selectedAiCost} 积分。`, "success");
    } catch (err: any) {
      // AbortError 是用户主动取消，不算错误
      if (err?.name === "AbortError") {
        showToast("已取消生成", "info");
      } else {
        setAiChatMessages((prev) => [
          ...prev,
          {
            id: `assistant-error-${Date.now()}`,
            role: "assistant",
            content: `生成失败：${err.message || "自主建站服务正忙，请稍候再试。"}`,
          },
        ].slice(-12));
        showToast(err.message || "自主建站服务正忙，请稍候再试。", "error");
      }
    } finally {
      setGeneratingPage(false);
      setStreamProgress(null);
      // 保留 streamingHtmlText 用于结束瞬间渲染（下一帧会被 applyHtmlContent 覆盖）
      // 但 ref 需要清理以便下次使用
      streamingHtmlAccumRef.current = "";
      pageGenAbortRef.current = null;
      // ★ 清除持久化的 taskId
      setActiveTaskId("");
      try { localStorage.removeItem(ACTIVE_TASK_STORAGE_KEY); } catch { /* ignore */ }
    }
  };

  // 取消流式生成：调用服务端取消端点（同时本地 abort SSE 连接）
  const pageGenAbortRef = useRef<AbortController | null>(null);
  const cancelPageGeneration = async () => {
    // 本地中断 SSE 流（让前端立即停止读取）
    if (pageGenAbortRef.current) {
      pageGenAbortRef.current.abort();
      pageGenAbortRef.current = null;
    }
    // 服务端取消任务（停止上游大模型请求）
    const tid = activeTaskId;
    if (tid) {
      try {
        const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || "";
        await fetch("/api/generation-cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
          body: JSON.stringify({ taskId: tid }),
        });
      } catch { /* ignore */ }
    }
    showToast("已中断大模型生成请求", "info");
  };

  // ★ 进入 AI 生成页（或刷新页面）时检查 localStorage 中的活动任务，自动恢复
  const resumeActiveTask = useCallback(async () => {
    let stored: { taskId?: string; prompt?: string; draftId?: string; startedAt?: number } | null = null;
    try {
      const raw = localStorage.getItem(ACTIVE_TASK_STORAGE_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch { /* ignore */ }
    if (!stored?.taskId) return;
    const tid = stored.taskId;
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || "";
    if (!token) return;
    try {
      const resp = await fetch(`/api/generation-status?taskId=${encodeURIComponent(tid)}`, {
        headers: { "Authorization": `Bearer ${token}` },
      });
      if (resp.status === 404) {
        localStorage.removeItem(ACTIVE_TASK_STORAGE_KEY);
        return;
      }
      if (!resp.ok) return;
      const data = await resp.json();
      // 已完成：把结果应用到沙箱
      if (data.status === "done" && data.finalPayload?.html) {
        applyHtmlContent(data.finalPayload.html, "AI 对话生成.html");
        const assistantContent = data.finalPayload.assistantMessage || "已生成完整 HTML（从上次任务恢复）。";
        const restoredPrompt: string = stored.prompt || data.prompt || "（上次会话）";
        setAiChatMessages((prev) => [
          ...prev,
          { id: `user-restored-${Date.now()}`, role: "user", content: restoredPrompt },
          { id: `assistant-restored-${Date.now()}`, role: "assistant", content: assistantContent },
        ].slice(-12));
        setActiveTaskId("");
        localStorage.removeItem(ACTIVE_TASK_STORAGE_KEY);
        showToast("✨ 已恢复上次的生成结果", "success");
        return;
      }
      if (data.status === "failed" || data.status === "cancelled") {
        setActiveTaskId("");
        localStorage.removeItem(ACTIVE_TASK_STORAGE_KEY);
        if (data.errorMessage) showToast(`上次生成失败：${data.errorMessage}`, "warning");
        return;
      }
      // 进行中（pending/running）：进入生成态、回填累计 HTML、SSE 重连
      setActiveTaskId(tid);
      setGeneratingPage(true);
      setStreamProgress(data.totalBytes || 0);
      if (data.accumulatedHtml) {
        streamingHtmlAccumRef.current = data.accumulatedHtml;
        setStreamingHtmlText(data.accumulatedHtml);
        const tail = data.accumulatedHtml.length > 240 ? data.accumulatedHtml.slice(-240) : data.accumulatedHtml;
        setStreamingCodeTail(tail);
      }
      const restoredPrompt: string = stored.prompt || data.prompt || "（上次会话）";
      setAiChatMessages((prev) => {
        if (prev.some((m) => m.content === restoredPrompt)) return prev;
        return [...prev, { id: `user-restored-${Date.now()}`, role: "user", content: restoredPrompt }].slice(-10);
      });
      const abortController = new AbortController();
      pageGenAbortRef.current = abortController;
      try {
        const res = await fetch("/api/generate-page-stream", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "Accept": "text/event-stream",
          },
          body: JSON.stringify({ taskId: tid, userId: currentUser?.id }),
          signal: abortController.signal,
        });
        if (res.status === 404) throw new Error("任务不存在或已过期");
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("text/event-stream")) {
          // 任务已结束，返回 JSON 快照
          const json = await res.json().catch(() => ({}));
          if (json.status === "done" && json.finalPayload?.html) {
            applyHtmlContent(json.finalPayload.html, "AI 对话生成.html");
            const ac = json.finalPayload.assistantMessage || "已生成完整 HTML。";
            setAiChatMessages((prev) => [...prev, { id: `assistant-${Date.now()}`, role: "assistant", content: ac }].slice(-12));
            showToast("✨ 上次任务已完成", "success");
          }
          return;
        }
        if (!res.body) throw new Error("重连失败：服务端未返回 SSE 流");
        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";
        let finalData: any = null;
        let meta: any = null;
        let streamError: string | null = null;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let frameEnd: number;
          while ((frameEnd = buffer.indexOf("\n\n")) >= 0) {
            const frame = buffer.slice(0, frameEnd);
            buffer = buffer.slice(frameEnd + 2);
            let event = "message";
            let data = "";
            for (const line of frame.split("\n")) {
              if (line.startsWith("event:")) event = line.slice(6).trim();
              else if (line.startsWith("data:")) data += line.slice(5).trim();
            }
            if (!data) continue;
            let payload: any;
            try { payload = JSON.parse(data); } catch { continue; }
            if (event === "meta") meta = payload;
            else if (event === "delta-replay") {
              const replayText: string = payload.text || "";
              const replayBytes: number = typeof payload.bytes === "number" ? payload.bytes : 0;
              if (replayText) {
                streamingHtmlAccumRef.current = replayText;
                setStreamingHtmlText(replayText);
                const tail = replayText.length > 240 ? replayText.slice(-240) : replayText;
                setStreamingCodeTail(tail);
              }
              if (replayBytes > 0) setStreamProgress(replayBytes);
            } else if (event === "delta") {
              const text: string = payload.text || "";
              const totalBytes: number = typeof payload.bytes === "number" ? payload.bytes : 0;
              if (text) {
                streamingHtmlAccumRef.current += text;
                const next = streamingHtmlAccumRef.current;
                setStreamingHtmlText(next);
                const tail = next.length > 240 ? next.slice(-240) : next;
                setStreamingCodeTail(tail);
              }
              if (totalBytes > 0) setStreamProgress(totalBytes);
            } else if (event === "progress") {
              if (typeof payload.bytes === "number") setStreamProgress(payload.bytes);
            } else if (event === "done") {
              finalData = payload;
              setStreamProgress("finalizing");
              // ★ 收到终态事件立即退出读循环，不依赖连接关闭（防挂起）
              break;
            } else if (event === "error") {
              streamError = payload.error || "服务端流式生成失败";
              break;
            } else if (event === "cancelled") {
              streamError = "已取消生成";
              break;
            }
          }
          if (streamError) break;
        }
        if (streamError && streamError !== "已取消生成") throw new Error(streamError);
        if (finalData?.html && applyHtmlContent(finalData.html, "AI 对话生成.html")) {
          const assistantContent = finalData.assistantMessage || `已由 ${meta?.providerName || "大模型"} 恢复生成。`;
          setAiChatMessages((prev) => [...prev, { id: `assistant-${Date.now()}`, role: "assistant", content: assistantContent }].slice(-12));
          showToast(`✨ 上次任务已完成并恢复显示`, "success");
          onRefresh();
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          console.warn("resume SSE failed", err?.message);
          showToast(`恢复上次任务失败：${err.message || "未知错误"}`, "warning");
        }
      } finally {
        setGeneratingPage(false);
        setStreamProgress(null);
        streamingHtmlAccumRef.current = "";
        pageGenAbortRef.current = null;
        setActiveTaskId("");
        try { localStorage.removeItem(ACTIVE_TASK_STORAGE_KEY); } catch { /* ignore */ }
      }
    } catch (e) {
      console.warn("resumeActiveTask error", e);
    }
  }, [currentUser]);

  // 用户登录后、进入发布/AI 生成 tab 时尝试恢复（仅一次，避免重复触发）
  useEffect(() => {
    if (!currentUser) return;
    if (activeTab !== "publish") return;
    if (sessionStorage.getItem("ys_task_resume_attempted")) return;
    sessionStorage.setItem("ys_task_resume_attempted", "1");
    resumeActiveTask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, activeTab]);

  // Handle Image generation with Gemini or high-fidelity Unsplash matching
  const handleGenerateImage = async () => {
    if (!currentUser) {
      triggerGuestAuthRedirect();
      return;
    }

    if (!bgPromptText.trim()) {
      showToast("请输入您需要的大模型海报宣传底图概念描述（如：Modern workspace with orange accessories or minimalist aesthetic layout）！", "warning");
      return;
    }

    if (currentUser.points < config.imageGenPointsCost) {
      showToast(`积分不足！生成背景图需要 ${config.imageGenPointsCost} 积分，目前仅有 ${currentUser.points} 积分。`, "warning");
      return;
    }

    setGeneratingImage(true);
    try {
      const res = await authedFetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: bgPromptText,
          userId: currentUser.id
        })
      });

      // 防 HTML 兜底：网关返回非 JSON 时给出友好提示
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        if (res.status === 504 || res.status === 502) {
          throw new Error("大模型绘图超时，服务端已断开连接（网关 502/504）。请稍后重试。");
        }
        throw new Error(`服务异常响应（HTTP ${res.status}，非 JSON）。可能网关拦截或服务进程重启中。`);
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "图片绘制失败");
      }

      setBgInput(data.imageUrl);
      onRefresh();
      showToast(`🎨 极致背景海报已运用成功！已扣除 ${config.imageGenPointsCost} 积分。我们也将新海报预览在当前生成框的底色中。`, "success");
    } catch (err: any) {
      showToast(err.message || "大模型AI绘图引擎超时，请核实网络。", "error");
    } finally {
      setGeneratingImage(false);
    }
  };

  // Save/Publish the current design into personal inventory
  const handleSavePage = async () => {
    if (!currentUser) {
      triggerGuestAuthRedirect();
      return;
    }

    if (!workTitle.trim()) {
      showToast("项目标题必须填写！", "warning");
      return;
    }

    const htmlValidation = validateHtmlDocument(rawHtmlText);
    if (!htmlValidation.valid) {
      showToast(htmlValidation.message, "error");
      return;
    }

    setSavingWork(true);
    try {
      const isEditing = !!editingWork;
      const res = await authedFetch(isEditing ? "/api/works/update" : "/api/works/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEditing ? {
          workId: editingWork.id,
          title: workTitle,
          description: workDesc,
          html: rawHtmlText,
          background: bgInput,
          category: workCategory,
          categoryId: editingWork.categoryId || null,
          isMarket: false,
          marketStatus: "private"
        } : {
          userId: currentUser.id,
          title: workTitle,
          description: workDesc,
          html: rawHtmlText,
          background: bgInput,
          category: workCategory,
          isMarket: false,
          draftId: aiDraftId
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");

      onRefresh();
      const reviewEnabled = config.contentReviewEnabled !== false;
      const isApproved = data.work?.contentReviewStatus === "approved";
      showToast(isEditing
        ? (reviewEnabled
            ? `✅ 作品【${workTitle}】已更新，并已重新执行自动审核。`
            : `✅ 作品【${workTitle}】已更新，访问链接已自动开放。`)
        : (reviewEnabled && !isApproved
            ? `💾 作品【${workTitle}】已保存！正在等待管理员审核通过后公开访问。`
            : `💾 恭喜，作品【${workTitle}】已发布成功！访问链接已自动开放，支持浏览统计与分发。`), "success");
      setEditingWork(null);
      if (!isEditing) {
        setAiDraftId(`draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      }
      setActiveTab("my-works");
    } catch (err: any) {
      showToast(err.message || "作品存档异常。", "error");
    } finally {
      setSavingWork(false);
    }
  };

  // Toggle Publish of custom works into the Public Market
  const handleToggleMarketStatus = async (work: Work, publishToMarket: boolean) => {
    try {
      const res = await authedFetch("/api/works/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workId: work.id,
          isMarket: publishToMarket
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      onRefresh();
      showToast(publishToMarket ? "🚀 已成功上架到公共作品市场！所有人均可预览该设计并直接下载或点墨互动！" : "已将该创意产品页从市场下架归档。", "success");
    } catch (err: any) {
      showToast("上架市场属性变动失败: " + err.message, "error");
    }
  };

  const buildWorkShareUrl = (work: Work) => {
    const path = work.shareUrl || (work.shareSlug ? `/w/${work.shareSlug}` : `/w/${work.id}`);
    return `${window.location.origin}${path}`;
  };

  const handleStartEditWork = (work: Work) => {
    if (work.marketStatus === "approved" || work.isMarket) {
      showToast("已进入作品模板库的作品禁止直接编辑，请克隆为新作品后再修改。", "warning");
      return;
    }
    setEditingWork(work);
    setRawHtmlText(work.html || DEFAULT_EDITOR_HTML);
    setWorkTitle(work.title || "未命名作品");
    setWorkDesc(work.description || "");
    setWorkCategory(work.category || "其他");
    setBgInput(work.background || "#f5f5f7");
    setPublishMode("paste-upload");
    setPreviewPaneTab("preview");
    setUserHasEditedHtml(true);
    setActiveTab("publish");
    showToast(`已进入《${work.title}》编辑模式，发布后将更新原作品并重新自动审核。`, "info");
  };

  const buildReferralUrl = (referrerCode: string) => `${window.location.origin}?ref=${encodeURIComponent(referrerCode)}`;

  // Track page preview view statistics
  const handleTrackViews = (workId: string, type: "view" | "click") => {
    fetch("/api/works/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId, type })
    }).then(() => {
      // Refresh DB state quietly without full UI block
      fetch("/api/db/get-all")
        .then(r => r.json())
        .then(data => onRefresh());
    }).catch(e => console.error(e));
  };

  // Trigger modal display and increment metric
  const openWorkPreviewModal = (work: Work) => {
    setViewingWork(work);
    handleTrackViews(work.id, "view");
  };

  // Action simulate of form inside works
  const handleTriggerMockClick = (work: Work) => {
    handleTrackViews(work.id, "click");
    showToast("📢 用户互动点击成功记录！该创意页面‘点击/触发次数’已全链路指标上报 +1！", "info");
  };

  // Download code as HTML file to computer
  const downloadHtmlFile = (filename: string, text: string) => {
    const element = document.createElement("a");
    const file = new Blob([text], { type: "text/html;charset=utf-8" });
    element.href = URL.createObjectURL(file);
    element.download = filename.endsWith(".html") ? filename : `${filename}.html`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  // Copy raw HTML to clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast("📋 HTML 自适应代码已完整保存到您的剪贴板！可以直接贴在任何建站端使用。", "success");
  };

  const pasteFromClipboard = async () => {
    try {
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (!text.trim()) {
          showToast("剪贴板暂无可粘贴内容。", "warning");
          return;
        }
        const validation = validateHtmlDocument(text);
        if (!validation.valid) {
          showToast(validation.message, "error");
          return;
        }
        setRawHtmlText(text);
        const matchTitle = text.match(/<title>([^<]+)<\/title>/i);
        if (matchTitle && matchTitle[1]) {
          setWorkTitle(matchTitle[1].trim());
        }
        showToast("已从剪贴板粘贴 HTML 内容。", "success");
        return;
      }
    } catch (error) {
      console.error('clipboard read failed', error);
    }

    showToast("浏览器限制自动读取剪贴板，请按 Ctrl+V / Cmd+V 完成粘贴。", "info");
    const fallback = pasteFallbackRef.current;
    if (fallback) {
      fallback.value = "";
      fallback.focus();
    }
  };

  // Clone community page to self-owned works
  const handleCloneFromMarket = async (work: Work) => {
    if (!currentUser) {
      triggerGuestAuthRedirect();
      return;
    }
    const useCost = Math.max(0, Number(config.marketTemplateUseCost || 0));
    if (useCost > 0 && currentUser.points < useCost) {
      showToast(`积分不足！使用市场模板需要 ${useCost} 积分，当前仅有 ${currentUser.points} 积分。`, "warning");
      return;
    }
    try {
      const res = await authedFetch("/api/works/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          title: `${work.title} (自营复生版)`,
          description: `自市场搬运并复生的作品: ${work.description}`,
          html: work.html,
          background: work.background,
          category: work.category,
          isMarket: false,
          sourceMarketWorkId: work.id
        })
      });

      if (!res.ok) throw new Error("搬运作品失败");
      onRefresh();
      
      // NEW: Automatically populate editor
      setRawHtmlText(work.html);
      setWorkTitle(`${work.title} (自营复生版)`);
      setWorkDesc(`自市场搬运并复生的作品: ${work.description}`);
      setBgInput(work.background);
      setWorkCategory(work.category);

      showToast(`✨ 模版一键套用极速完成！【${work.title}】的适配代码已被导入您的作品库，并已同步至发布输入框！${useCost > 0 ? `已扣减 ${useCost} 积分。` : ""}`, "success");
      setActiveTab("publish");
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Purchase subscriptions and charging points
  const handlePurchasePackage = async (packageId: string) => {
    if (!currentUser) {
      triggerGuestAuthRedirect();
      return false;
    }
    try {
      const res = await authedFetch("/api/points/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id, packageId })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "套餐购买失败");
      }
      onRefresh();
      showToast(data.message, "success");
      return true;
    } catch (err: any) {
      showToast("❌ 套餐订阅异常: " + err.message, "error");
      return false;
    }
  };

  // Update Profile setting
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccessMsg("");

    try {
      const res = await authedFetch("/api/auth/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          email: editEmail,
          password: editPassword || undefined,
          avatar: editAvatar
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "修改失败");

      onRefresh();
      setProfileSuccessMsg("🎉 个人基本配置、头像URL和密码已保存生效！");
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Calculated arrays
  const allMyWorks = currentUser ? (db?.works.filter(w => w.userId === currentUser.id) || []) : [];
  const myWorks = activeCategoryId 
    ? allMyWorks.filter(w => w.categoryId === activeCategoryId)
    : allMyWorks;

  const totalViews = allMyWorks.reduce((sum, w) => sum + (w.views || 0), 0);
  const totalClicks = allMyWorks.reduce((sum, w) => sum + (w.clicks || 0), 0);

  // Custom categories helper
  const myCategories = currentUser?.customCategories || [];

  const handleCreateFolder = async () => {
    if (!currentUser) return;
    if (!newFolderName.trim()) return;
    setFolderProcessing(true);
    try {
      const newCategories = [
        ...myCategories,
        { id: `cat-${Date.now()}`, name: newFolderName.trim() }
      ];
      const res = await authedFetch("/api/auth/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id, customCategories: newCategories })
      });
      if (res.ok) {
        onRefresh();
        setNewFolderName("");
      }
    } catch (err) {
      showToast("创建文件夹失败", "error");
    } finally {
      setFolderProcessing(false);
    }
  };

  const handleMoveWork = async (workId: string, categoryId: string | undefined) => {
    try {
      const res = await authedFetch("/api/works/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId, categoryId })
      });
      if (res.ok) onRefresh();
    } catch (err) {
      showToast("移动失败", "error");
    }
  };

  const handleSubmitWorkReview = async (workId: string) => {
    try {
      const res = await authedFetch("/api/works/submit-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "提交审核失败");
      onRefresh();
      const submitCostText = (config.submitTemplateReviewCost || 0) > 0 ? `，已扣减 ${config.submitTemplateReviewCost} 积分` : "";
      const rewardText = (config.templateApprovedRewardPoints || 0) > 0 ? `并奖励 ${config.templateApprovedRewardPoints} 积分` : "";
      showToast(`作品已提交管理员审核${submitCostText}，审核通过后将进入作品模板库${rewardText}。`, "success");
    } catch (err: any) {
      showToast(err.message || "提交审核失败", "error");
    }
  };

  const handleAppealWork = async (work: Work) => {
    let appealText = "";
    showConfirm({
      title: "提交公开访问申诉",
      message: `作品《${work.title}》当前未开放公开访问。请说明作品用途、外链用途或整改情况，管理员会重新审核。`,
      confirmText: "提交申诉",
      cancelText: "取消",
      tone: "info",
      inputLabel: "申诉说明",
      inputPlaceholder: "例如：作品为企业活动页，外链仅跳转官方报名页，无违法违规内容。",
      inputMultiline: true,
      onInputChange: (value) => { appealText = value; },
      onConfirm: async () => {
        try {
          const res = await authedFetch("/api/works/appeal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workId: work.id, appealText })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "申诉提交失败");
          await onRefresh();
          showToast("申诉已提交，等待管理员复审。", "success");
        } catch (err: any) {
          showToast(err.message || "申诉提交失败", "error");
        }
      }
    });
  };

  const handleDeleteWork = async (workId: string, isMarket: boolean) => {
    if (isMarket) {
      showToast("⚠️ 此作品已发布在集市，无法删除！", "warning");
      return;
    }
    showConfirm({
      title: "删除作品",
      message: "确定要删除此作品吗？删除后无法恢复。",
      confirmText: "确认删除",
      cancelText: "取消",
      tone: "warning",
      onConfirm: async () => {
        try {
          const res = await authedFetch("/api/works/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workId })
          });
          if (res.ok) {
            onRefresh();
            showToast("作品已删除", "success");
          }
        } catch (err) {
          showToast("删除失败", "error");
        }
      },
    });
    return;
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (!currentUser) return;
    if (allMyWorks.some(w => w.categoryId === categoryId)) {
      showToast("⚠️ 文件夹内还有作品，无法删除！", "warning");
      return;
    }
    const newCategories = myCategories.filter(c => c.id !== categoryId);
    try {
      const res = await authedFetch("/api/auth/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id, customCategories: newCategories })
      });
      if (res.ok) onRefresh();
    } catch (err) {
      showToast("删除文件夹失败", "error");
    }
  };

  // Filtered market cards
  const marketWorks = (db?.works.filter(w => w.isMarket && w.marketStatus === "approved") || [])
    .sort((a, b) => {
      if (!!b.recommended !== !!a.recommended) {
        return Number(!!b.recommended) - Number(!!a.recommended);
      }
      return (b.views + b.clicks) - (a.views + a.clicks);
    })
    .filter(w => {
    const categoryMatch = marketCategoryFilter === "全部产品" || w.category === marketCategoryFilter;
    const searchMatch = w.title.toLowerCase().includes(marketSearchText.toLowerCase()) ||
                        w.username.toLowerCase().includes(marketSearchText.toLowerCase()) ||
                        w.description.toLowerCase().includes(marketSearchText.toLowerCase());
    return categoryMatch && searchMatch;
  });

  const communityTopRanked = (db?.works.filter(w => w.isMarket && w.marketStatus === "approved" && w.recommended && (w.rankOrder || 0) > 0) || [])
    .sort((a, b) => (a.rankOrder || 0) - (b.rankOrder || 0))
    .slice(0, 3);

  // Referral / Promotion analysis
  const myReferrals = currentUser ? (db?.referrals.filter(ref => ref.inviterId === currentUser.id) || []) : [];
  const inviteEarnedPoints = myReferrals.reduce((sum, ref) => sum + (ref.pointsEarned || 0), 0);

  // Point Log Analysis for Profile history
  const myLogs = currentUser ? (db?.pointLogs.filter(log => log.userId === currentUser.id)
    .sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) || []) : [];

  return (
    <GlobalDragOverlay onFile={handleGlobalDragFile}>
    <div
      className="flex flex-col min-h-screen relative"
    >
      {/* Global Drag Overlay replaced by GlobalDragOverlay component */}
      {/* Navbar Minimalist iOS Style */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3 select-none">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white scale-100 hover:scale-105 transition-transform duration-200">
            <BrandGlyph className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-gray-900">
              一闪·灵光 <span className="text-[14px] bg-orange-100 text-orange-600 font-medium px-1.5 py-0.5 rounded-full ml-1">v1.2 Beta</span>
            </h1>
            <p className="text-[14px] text-gray-400 font-medium tracking-widest uppercase">免费 AI 网页生成 · 产品演示H5</p>
          </div>
        </div>

        {/* Global tab routing */}
        <nav className="hidden md:flex items-center space-x-1.5">
          {[
            { id: "publish", label: "AI 智绘发布", icon: PlusCircle },
            { id: "my-works", label: "我的作品库", icon: FileCode },
            { id: "market", label: "作品模板库", icon: ShoppingBag },
            { id: "promotion", label: "推广赚积分", icon: Share2 },
            { id: "profile", label: "个人配置与流水", icon: UserIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const isTabLocked = !currentUser && (tab.id === "my-works" || tab.id === "promotion" || tab.id === "profile");
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (isTabLocked) {
                    triggerGuestAuthRedirect();
                    return;
                  }
                  setActiveTab(tab.id as any);
                }}
                className={`flex items-center space-x-1 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all ${
                  isTabLocked
                    ? "text-gray-300 hover:text-gray-400 cursor-pointer"
                    : activeTab === tab.id
                    ? "bg-orange-500 text-white shadow-md shadow-orange-500/10"
                    : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#111]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {isTabLocked && <Lock className="w-2.5 h-2.5 text-gray-300 ml-0.5" />}
              </button>
            );
          })}
        </nav>

        {/* Account indicator & quick admin toggle if available */}
        <div className="flex items-center space-x-4 relative">
          
          {/* Auth warning tooltip positioning */}
          {showAuthWarningTooltip && (
            <div className="absolute right-0 top-14 bg-[#111] border border-gray-800 text-white text-[13px] font-medium py-2.5 px-4 rounded-2xl shadow-2xl z-50 animate-bounce flex items-center space-x-1 w-max">
              <span className="text-amber-400">⚠️</span>
              <span>当前未登录，正在跳转~</span>
              <span className="absolute -top-1.5 right-6 w-3 h-3 bg-[#111] border-l border-t border-gray-800 transform rotate-45"></span>
            </div>
          )}

          {/* Points display widget */}
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                onTriggerLogin();
                return;
              }
              setIsPurchaseModalOpen(true);
            }}
            title={currentUser ? "购买套餐 / 充值积分" : "登录后购买套餐"}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full border transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-orange-200 ${
              !currentUser 
                ? "bg-amber-50 hover:bg-amber-100 text-amber-600 border-amber-100 cursor-pointer animate-pulse" 
                : "bg-[#f5f5f7] hover:bg-orange-50 hover:border-orange-100 border-gray-100 cursor-pointer"
            }`}
          >
            <Coins className={`w-4 h-4 ${!currentUser ? "text-amber-500" : "text-orange-500"}`} />
            <span className="text-xs font-black text-[#111] tracking-tight">
              {currentUser ? currentUser.points : "游客点数"}
            </span>
            <span className="text-[14px] text-gray-400 font-bold">P</span>
          </button>

          <div className="flex items-center space-x-3">
            {/* User profile brief */}
            <div className="hidden sm:block text-right select-none">
              <span className="text-xs font-medium text-gray-800 block truncate max-w-[100px] leading-none">
                {currentUser ? currentUser.username : (
                  <span onClick={onTriggerLogin} className="text-orange-500 hover:underline cursor-pointer">登录/注册</span>
                )}
              </span>
              <span className="text-[14px] text-gray-400 uppercase tracking-widest font-normal block mt-1">
                {currentUser ? (currentUser.isAdmin ? "系统管理员" : "极客创作者") : "游客创作身份"}
              </span>
            </div>

            <img 
              onClick={!currentUser ? onTriggerLogin : () => setActiveTab("profile")}
              src={currentUser ? currentUser.avatar : "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80"} 
              alt="avatar" 
              className="w-9 h-9 object-cover rounded-full ring-2 ring-orange-100 hover:ring-orange-300 cursor-pointer transition select-none"
            />

            {currentUser && currentUser.isAdmin && (
              <button
                onClick={onToggleAdmin}
                className="px-3.5 py-2 bg-gradient-to-tr from-rose-500 to-orange-500 hover:from-rose-600 text-white font-medium text-[14px] rounded-full uppercase tracking-widest shadow-lg shadow-rose-500/15"
              >
                进入管理后台
              </button>
            )}

            {currentUser && (
              <button
                onClick={onLogout}
                className="p-2 text-gray-400 hover:text-red-500 rounded-full bg-gray-50 hover:bg-red-50 transition"
                title="退出登录"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile navigation bar */}
      <div className="md:hidden bg-white border-b border-gray-100 px-1.5 py-2.5 grid grid-cols-5 gap-1 select-none">
        {[
          { id: "publish", label: "AI智绘" },
          { id: "my-works", label: "作品库" },
          { id: "market", label: "市场模版" },
          { id: "promotion", label: "推广返现" },
          { id: "profile", label: "个人中心" },
        ].map((tab) => {
          const isTabLocked = !currentUser && (tab.id === "my-works" || tab.id === "promotion" || tab.id === "profile");
          return (
            <button
              key={tab.id}
              onClick={() => {
                if (isTabLocked) {
                  triggerGuestAuthRedirect();
                  return;
                }
                setActiveTab(tab.id as any);
              }}
              className={`py-1.5 px-0.5 rounded-lg text-[14px] sm:text-xs font-medium transition-all flex items-center justify-center space-x-0.5 ${
                isTabLocked
                  ? "text-gray-300 font-medium bg-gray-50/40"
                  : activeTab === tab.id
                  ? "bg-gradient-to-tr from-orange-500 to-amber-500 text-white shadow-sm shadow-orange-500/10"
                  : "text-gray-500 hover:bg-gray-50 hover:text-gray-800"
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {isTabLocked && <Lock className="w-2.5 h-2.5 text-gray-300 shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Main workspace frame */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-[11px] md:p-[19px] select-none">
        
        {/* TAB 1: PUBLISH / AI CREATIVE ENGINE */}
        {activeTab === "publish" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-in fade-in duration-300 h-auto lg:h-[750px] overflow-visible lg:overflow-hidden">
            {/* Left controller: Sub-modes, Code Paste, File upload & parameters switcher */}
            <div className="lg:col-span-6 h-auto lg:h-[750px] flex flex-col bg-white rounded-[32px] p-4 border border-gray-100 shadow-sm overflow-visible lg:overflow-hidden">
              {/* Title Header (Compact for above-the-fold design) */}
              <div className="space-y-1 mb-3 shrink-0">
                <h2 className="text-base font-normal text-gray-800 tracking-tight flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                  <span>免费在线网页生成器 · 想法秒变产品演示页</span>
                </h2>
                <p className="text-[14px] text-gray-400 font-medium leading-tight">
                  粘贴代码或用 AI 智绘，几秒生成 iOS/移动/PC 自适应的 H5 产品宣传单页。完全免费、即写即发、一键分享。
                </p>
              </div>

              {/* Central Switch Tabs Selector */}
              <div className="flex bg-[#f3f3f6] p-1 rounded-xl font-medium text-xs select-none border border-gray-100 shrink-0 mb-3.5">
                <button
                  type="button"
                  onClick={() => setPublishMode("paste-upload")}
                  className={`flex-1 py-1.5 px-1 rounded-lg transition-all duration-300 flex items-center justify-center space-x-1 text-[14px] sm:text-xs ${
                    publishMode === "paste-upload"
                      ? "bg-white text-orange-600 shadow-sm"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5 text-orange-500" />
                  <span>1. 粘贴或上传代码</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPublishMode("conversational")}
                  className={`flex-1 py-1.5 px-1 rounded-lg transition-all duration-300 flex items-center justify-center space-x-1 text-[14px] sm:text-xs relative ${
                    publishMode === "conversational"
                      ? "bg-white text-orange-600 shadow-sm"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
                  <span>2. 大模型对话生成</span>
                  {!currentUser?.isPremium && (
                    <span className="bg-red-100 text-red-500 text-[13px] font-medium px-1 rounded-full flex items-center scale-90">
                      <Lock className="w-2 h-2" />
                    </span>
                  )}
                </button>
              </div>

              {/* Scrollable Container for Settings & Forms */}
              <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-3.5 scrollbar-thin">
                {/* Mode A: Paste HTML Code and Upload Files */}
                {publishMode === "paste-upload" && (
                  <div className="space-y-2.5 animate-in fade-in duration-300">
                    {/* Visual Drop / Micro Upload Panel */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsHtmlDragActive(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        setIsHtmlDragActive(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsHtmlDragActive(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) {
                          handleDropHtmlFile(file);
                        }
                      }}
                      className={`bg-[#fcfcfd] rounded-2xl p-3 border flex items-center justify-between gap-3 transition-all ${
                        isHtmlDragActive
                          ? "border-orange-300 bg-orange-50/60 shadow-[0_0_0_3px_rgba(249,115,22,0.10)]"
                          : selectedHtmlFileName
                            ? "border-emerald-200 bg-emerald-50/30"
                            : "border-gray-100"
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <h4 className="text-[13px] font-normal text-gray-800 flex items-center space-x-1">
                          <span>导入本端 HTML 文件</span>
                        </h4>
                        <p className="text-[12px] text-gray-400 font-medium leading-tight">
                          {selectedHtmlFileName
                            ? `已选中文件：${selectedHtmlFileName}`
                            : isHtmlDragActive
                              ? "松开即可导入 HTML 文件"
                              : "支持点击选择或拖拽 HTML 文件上传"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {selectedHtmlFileName && (
                          <button
                            type="button"
                            onClick={() => setSelectedHtmlFileName("")}
                            className="px-2.5 py-1.5 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 text-gray-600 hover:text-red-500 font-medium text-[13px] rounded-lg transition"
                          >
                            取消选择
                          </button>
                        )}
                        <label className="px-3 py-1.5 bg-white hover:bg-orange-50 border border-gray-200 hover:border-orange-200 text-gray-700 hover:text-orange-600 font-medium text-[14px] rounded-lg cursor-pointer transition shadow-sm shrink-0">
                          <span>{selectedHtmlFileName ? "重新选择" : "选择文件"}</span>
                          <input 
                            type="file" 
                            accept=".html,.htm" 
                            onChange={handleHtmlFileUpload} 
                            className="hidden" 
                          />
                        </label>
                      </div>
                    </div>

                    {/* Paste raw HTML segment */}
                    <div className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm space-y-2">
                      <textarea
                        ref={pasteFallbackRef}
                        onPaste={(e) => {
                          const text = e.clipboardData.getData('text');
                          if (!text.trim()) return;
                          const validation = validateHtmlDocument(text);
                          if (!validation.valid) {
                            showToast(validation.message, "error");
                            return;
                          }
                          setRawHtmlText(text);
                          setUserHasEditedHtml(true);
                          const matchTitle = text.match(/<title>([^<]+)<\/title>/i);
                          if (matchTitle && matchTitle[1]) {
                            setWorkTitle(matchTitle[1].trim());
                          }
                          showToast("已通过快捷粘贴导入 HTML 内容。", "success");
                        }}
                        className="absolute opacity-0 pointer-events-none h-0 w-0"
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between border-b border-gray-50 pb-2">
                        <div className="flex items-center space-x-2">
                          <Code className="w-4 h-4 text-orange-500" />
                          <span className="text-[13px] font-normal text-gray-800">HTML网页代码</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button 
                            type="button"
                            onClick={pasteFromClipboard}
                            className="text-orange-600 hover:text-orange-700 font-medium text-[14px] flex items-center space-x-0.5"
                          >
                            <span>粘贴</span>
                          </button>
                          <button 
                            type="button"
                            onClick={() => {
                              setRawHtmlText("");
                              setSelectedHtmlFileName("");
                              setLoadedDefaultTemplate(true);
                            }}
                            className="text-orange-600 hover:text-orange-700 font-medium text-[14px] flex items-center space-x-0.5"
                          >
                            <span>清空</span>
                          </button>
                          <button 
                            type="button"
                            onClick={() => copyToClipboard(rawHtmlText)}
                            className="text-orange-600 hover:text-orange-700 font-medium text-[14px] flex items-center space-x-0.5"
                          >
                            <Copy className="w-3 h-3" />
                            <span>复制</span>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <textarea
                          rows={5}
                          value={rawHtmlText}
                          onChange={(e) => {
                            setRawHtmlText(e.target.value);
                            setUserHasEditedHtml(true);
                          }}
                          placeholder="请输入或直接粘贴完整的 HTML5 自适应代码..."
                          className="w-full p-3 font-mono text-[13px] leading-relaxed bg-[#f4f4f5] border border-gray-200 focus:bg-white text-gray-850 rounded-xl outline-none focus:border-orange-500 shadow-inner select-text"
                        />
                        <span className="text-[12px] text-gray-400 font-medium block pl-1">
                          💡 提示：输入框灰色背景，支持一页直显实时编译
                        </span>
                      </div>
                    </div>

                    {/* Settings card container */}
                    <div className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm space-y-2">
                      <div className="flex items-center space-x-2 border-b border-gray-50 pb-2">
                        <Layout className="w-4 h-4 text-orange-500" />
                        <span className="text-[13px] font-normal text-gray-800">项目发布与封面属性</span>
                      </div>

                      <div className="space-y-1.5 text-xs font-normal text-gray-700">
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[12px] text-gray-400 font-medium block mb-1">网页项目名称</label>
                            <input
                              type="text"
                              value={workTitle}
                              onChange={(e) => setWorkTitle(e.target.value)}
                              placeholder="如：新品折叠无人机首发"
                              className="w-full px-2.5 py-2 bg-gray-50 rounded-lg outline-none text-[13px]"
                            />
                          </div>
                          <div>
                            <label className="text-[12px] text-gray-400 font-medium block mb-1">展示分类</label>
                            <select
                              value={workCategory}
                              onChange={(e) => setWorkCategory(e.target.value)}
                              className="w-full px-2.5 py-2 bg-gray-50 rounded-lg outline-none text-[13px] text-gray-700 accent-orange-500"
                            >
                              {categories.map((cat, idx) => (
                                <option key={idx} value={cat}>{cat}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-12 gap-2.5 items-start">
                          <div className="col-span-5">
                            <label className="text-[12px] text-gray-400 font-medium block mb-1">精简推广导语</label>
                            <textarea
                              rows={3}
                              value={workDesc}
                              onChange={(e) => setWorkDesc(e.target.value)}
                              placeholder="填写吸引人气的亮点或者副文案..."
                              className="w-full px-2.5 py-2 bg-gray-50 rounded-lg outline-none text-[13px] resize-none"
                            />
                          </div>

                          <div className="col-span-7">
                            <label className="text-[12px] text-gray-400 font-medium block mb-1">封面背景 / 氛围图 URL</label>
                            <input
                              type="text"
                              value={bgInput}
                              onChange={(e) => setBgInput(e.target.value)}
                              placeholder="渐变值或氛围底图"
                              className="w-full px-2.5 py-2 bg-gray-50 text-[13px] rounded-lg outline-none border border-transparent focus:border-orange-100"
                            />

                            <div className="flex items-center flex-wrap gap-1 mt-1.5 select-none">
                              {[
                                { label: "极地", value: "#f5f5f7" },
                                { label: "橙红", value: "linear-gradient(135deg, #ff9500 0%, #ff5e3a 100%)" },
                                { label: "科技", value: "linear-gradient(135deg, #2c3e50 0%, #000000 100%)" },
                                { label: "金辉", value: "linear-gradient(135deg, #fce38a 0%, #f38181 100%)" }
                              ].map((item, idx) => {
                                const isSelected = bgInput.trim().toLowerCase() === item.value.trim().toLowerCase();
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setBgInput(item.value)}
                                    className={`px-2 py-0.5 text-[14px] font-medium rounded border transition-all ${
                                      isSelected
                                        ? "bg-orange-500 text-white border-orange-500 shadow-sm"
                                        : "bg-gray-100 hover:bg-orange-50 hover:text-orange-500 text-gray-500 border-gray-200/40"
                                    }`}
                                  >
                                    🎨 {item.label}
                                  </button>
                                );
                              })}
                              {!["#f5f5f7", "linear-gradient(135deg, #ff9500 0%, #ff5e3a 100%)", "linear-gradient(135deg, #2c3e50 0%, #000000 100%)", "linear-gradient(135deg, #fce38a 0%, #f38181 100%)"].some(val => val.trim().toLowerCase() === bgInput.trim().toLowerCase()) && (
                                <button
                                  type="button"
                                  className="px-2 py-0.5 text-[14px] font-medium rounded border bg-amber-500 text-white border-amber-500 shadow-sm text-center"
                                >
                                  ⚙️ 已选自定义色
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-1">
                        <button
                          onClick={handleSavePage}
                          disabled={savingWork}
                          className="w-full py-2.5 bg-[#111] hover:bg-orange-500 text-white font-medium text-[13px] tracking-wider rounded-xl shadow-lg hover:shadow-orange-500/10 transition flex items-center justify-center space-x-1.5 active:scale-95 duration-200"
                        >
                          {savingWork ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>发布网页至‘作品库’</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Mode 2: Conversational AI Generation */}
                {publishMode === "conversational" && (
                  <div className="space-y-4 animate-in fade-in duration-300">
                    {currentUser ? (
                      /* Fully active interactive AI Dialog generation engine */
                      <div className="space-y-4">
                        {/* Generative Prompt block */}
                        <div className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm space-y-2">
                          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                            <div className="flex items-center space-x-2">
                              <Sparkles className="w-4 h-4 text-orange-500 animate-pulse" />
                              <span className="text-[13px] font-normal text-gray-800">极速对话生成 HTML</span>
                            </div>
                            <span className="text-[14px] bg-orange-50 text-orange-600 font-normal px-1.5 py-0.5 rounded-full scale-90">
                              {selectedAiModel?.providerName || config.aiProviderName || "DeepSeek"} · {selectedAiModel?.modelName || config.aiModel || "deepseek-v4-flash"}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-end rounded-2xl bg-orange-50/50 border border-orange-100 p-2">
                              <div>
                                <label className="text-[12px] text-orange-600 font-medium block mb-1">选择大模型</label>
                                <select
                                  value={selectedAiModel?.id || ""}
                                  onChange={(e) => setSelectedAiModelId(e.target.value)}
                                  disabled={generatingPage || aiModels.length === 0}
                                  className="w-full px-3 py-2 bg-white rounded-xl border border-orange-100 text-[13px] text-gray-700 outline-none focus:border-orange-300 disabled:bg-gray-100"
                                >
                                  {aiModels.length === 0 ? (
                                    <option value="">暂无可用模型，请联系管理员配置</option>
                                  ) : (
                                    aiModels.map((model) => (
                                      <option key={model.id} value={model.id}>
                                        {model.displayName} · {model.pointsCost}积分/次{model.isDefault ? " · 默认" : ""}
                                      </option>
                                    ))
                                  )}
                                </select>
                              </div>
                              <div className="text-[12px] text-orange-700 bg-white px-3 py-2 rounded-xl border border-orange-100 whitespace-nowrap">
                                当前扣费 <b>{selectedAiCost}</b> 积分/次
                              </div>
                            </div>
                            <div className="max-h-48 overflow-y-auto rounded-xl bg-[#fafafa] border border-gray-100 p-2 space-y-2">
                              {aiChatMessages.map((message) => (
                                <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                                  <div className={`max-w-[86%] rounded-2xl px-3 py-2 text-[14px] leading-relaxed whitespace-pre-wrap ${message.role === "user" ? "bg-orange-500 text-white" : "bg-white text-gray-600 border border-gray-100"}`}>
                                    {message.content}
                                  </div>
                                </div>
                              ))}
                              {generatingPage && (
                                <div className="flex justify-start">
                                  <div className="bg-white text-gray-600 border border-orange-100 rounded-2xl px-3 py-2 text-[14px] flex flex-col gap-1.5 max-w-[86%]">
                                    <div className="flex items-center gap-2">
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-500 shrink-0" />
                                      <span className="transition-opacity duration-500" key={`${currentCarouselGroup}-${carouselIndex}`}>
                                        {currentCarouselText}
                                      </span>
                                    </div>
                                    {/* 字节数小字：仅 streaming 阶段显示 */}
                                    {typeof streamProgress === "number" && streamProgress > 0 && (
                                      <div className="text-[12px] text-gray-400 pl-5">
                                        已接收 {streamProgress.toLocaleString()} 字节 · 共 {(streamProgress / 1024).toFixed(1)} KB
                                      </div>
                                    )}
                                    {/* 流式代码末尾两行预览：浅灰色 monospace 11px，让用户看到代码逐行生成 */}
                                    {streamingCodeTail && (
                                      <div
                                        className="pl-5 font-mono text-[11px] leading-[1.45] text-gray-400/90 max-h-[2.9em] overflow-hidden break-all whitespace-pre-wrap"
                                        aria-live="polite"
                                      >
                                        {streamingCodeTail}
                                      </div>
                                    )}
                                    {/* 进度条：仅在持续接收 token 时显示 */}
                                    {typeof streamProgress === "number" && streamProgress > 0 && (
                                      <div className="flex items-center gap-2 mt-0.5">
                                        <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden">
                                          <div
                                            className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-300"
                                            style={{ width: `${Math.min(100, Math.log10(streamProgress + 10) * 35)}%` }}
                                          />
                                        </div>
                                        <button
                                          type="button"
                                          onClick={cancelPageGeneration}
                                          className="text-[12px] text-gray-400 hover:text-red-500 transition shrink-0"
                                          title="中断本次生成"
                                        >
                                          取消
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                            <label className="text-[12px] text-gray-400 font-medium uppercase tracking-wider block pl-1">
                              继续对话：描述新页面或修改右侧沙箱当前页面
                            </label>
                            <textarea
                              rows={3}
                              value={promptInput}
                              onChange={(e) => setPromptInput(e.target.value)}
                              onKeyDown={(e) => {
                                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                                  e.preventDefault();
                                  handleGeneratePage();
                                }
                              }}
                              placeholder="输入产品描述或修改要求：如 手冲瑰夏咖啡豆预订页，高级感，包含158特惠及预约表单；也可说：把按钮改成橙色渐变、加FAQ。"
                              className="w-full p-3 bg-[#f4f4f5] hover:bg-gray-100/50 focus:bg-white text-[13px] text-gray-700 placeholder-gray-400 border border-transparent focus:border-orange-200 outline-none rounded-xl transition leading-relaxed shadow-inner"
                            />
                            
                            {/* Point inspiration */}
                            <div className="space-y-1">
                              <span className="text-[12px] text-gray-400 font-medium uppercase pl-1">灵感源泉一键填入:</span>
                              <div className="flex flex-col gap-1">
                                {[
                                  "智能心率运动手表，配多维健康监测图表",
                                  "AI协同办公平台，iOS氛围，含提前申请表单"
                                ].map((preset, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => applyPresetPrompt(preset)}
                                    className="px-2 py-0.5 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 text-[14px] font-medium text-gray-500 rounded text-left transition truncate max-w-full"
                                    title={preset}
                                  >
                                    📌 {preset}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <button
                              onClick={handleGeneratePage}
                              disabled={generatingPage || !promptInput.trim()}
                              className="w-full py-3 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-200 disabled:text-gray-400 text-white text-[13px] font-medium rounded-xl shadow-lg transition flex items-center justify-center space-x-1.5 active:scale-95"
                            >
                              {generatingPage ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>AI 正在排版设计优雅页面...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>发送对话并生成 HTML（Ctrl/⌘ + Enter）</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Direct publish card for conversational generated HTML */}
                        <div className="bg-white rounded-2xl p-3 border border-orange-100 shadow-sm space-y-3">
                          <div className="flex items-center justify-between border-b border-orange-50 pb-2">
                            <div className="flex items-center space-x-2">
                              <Save className="w-4 h-4 text-orange-500" />
                              <span className="text-[13px] font-normal text-gray-800">发布生成网页至作品库</span>
                            </div>
                            <span className="text-[12px] text-orange-500 bg-orange-50 px-2 py-0.5 rounded-full font-medium">
                              生成后可一键收录
                            </span>
                          </div>

                          <div className="space-y-2 text-xs font-normal text-gray-700">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="text-[12px] text-gray-400 font-medium block mb-1">作品名称</label>
                                <input
                                  type="text"
                                  value={workTitle}
                                  onChange={(e) => setWorkTitle(e.target.value)}
                                  placeholder="如：AI 生成产品推广页"
                                  className="w-full px-3 py-2 bg-gray-50 rounded-lg outline-none text-[13px] border border-transparent focus:border-orange-100"
                                />
                              </div>
                              <div>
                                <label className="text-[12px] text-gray-400 font-medium block mb-1">作品分类</label>
                                <select
                                  value={workCategory}
                                  onChange={(e) => setWorkCategory(e.target.value)}
                                  className="w-full px-3 py-2 bg-gray-50 rounded-lg outline-none text-[13px] text-gray-700 accent-orange-500 border border-transparent focus:border-orange-100"
                                >
                                  {categories.map((cat, idx) => (
                                    <option key={idx} value={cat}>{cat}</option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div>
                              <label className="text-[12px] text-gray-400 font-medium block mb-1">作品简介</label>
                              <textarea
                                rows={2}
                                value={workDesc}
                                onChange={(e) => setWorkDesc(e.target.value)}
                                placeholder="补充这个 AI 生成网页的亮点说明..."
                                className="w-full px-3 py-2 bg-gray-50 rounded-lg outline-none text-[13px] resize-none border border-transparent focus:border-orange-100"
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleSavePage}
                            disabled={savingWork || generatingPage}
                            className="w-full py-2.5 bg-[#111] hover:bg-orange-500 disabled:bg-gray-200 disabled:text-gray-400 text-white font-medium text-[13px] tracking-wider rounded-xl shadow-lg hover:shadow-orange-500/10 transition flex items-center justify-center space-x-1.5 active:scale-95 duration-200"
                          >
                            {savingWork ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>{savingWork ? "正在发布至作品库..." : "发布网页至‘作品库’"}</span>
                          </button>

                          <p className="text-[12px] text-gray-400 leading-relaxed">
                            发布前会再次执行 HTML 安全校验，拦截危险脚本、跳转注入和高风险标签，确保作品库内容安全。
                          </p>
                        </div>

                        {/* AI Background graphics drawer */}
                        <div className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm space-y-2">
                          <div className="flex items-center justify-between border-b border-gray-50 pb-2">
                            <div className="flex items-center space-x-2">
                              <Layout className="w-4 h-4 text-orange-500" />
                              <span className="text-[13px] font-normal text-gray-800">渲染氛围底色 (Background)</span>
                            </div>
                          </div>

                          <div className="space-y-2 text-xs font-normal text-gray-700">
                           <div>
                              <span className="text-[12px] text-gray-400 font-medium block mb-1">网页外链背景图或渐变色</span>
                              <input
                                type="text"
                                value={bgInput}
                                onChange={(e) => setBgInput(e.target.value)}
                                placeholder="#ffffff 或 url(图片)"
                                className="w-full px-3 py-2 bg-gray-50 text-[13px] rounded-lg outline-none"
                              />
                              {/* Selection presets */}
                              <div className="flex items-center space-x-1 mt-1.5 select-none flex-wrap gap-1">
                                {[
                                  { label: "极地", value: "#f5f5f7" },
                                  { label: "橙红", value: "linear-gradient(135deg, #ff9500 0%, #ff5e3a 100%)" },
                                  { label: "科技", value: "linear-gradient(135deg, #2c3e50 0%, #000000 100%)" },
                                  { label: "金辉", value: "linear-gradient(135deg, #fce38a 0%, #f38181 100%)" }
                                ].map((item, idx) => {
                                  const isSelected = bgInput.trim().toLowerCase() === item.value.trim().toLowerCase();
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => setBgInput(item.value)}
                                      className={`px-1.5 py-0.5 text-[13px] font-medium rounded border transition-all ${
                                        isSelected
                                          ? "bg-orange-500 text-white border-orange-500 shadow-sm"
                                          : "bg-gray-100 hover:bg-orange-50 hover:text-orange-500 text-gray-500 border-gray-200/40"
                                      }`}
                                    >
                                      🎨 {item.label}
                                    </button>
                                  );
                                })}
                                {!["#f5f5f7", "linear-gradient(135deg, #ff9500 0%, #ff5e3a 100%)", "linear-gradient(135deg, #2c3e50 0%, #000000 100%)", "linear-gradient(135deg, #fce38a 0%, #f38181 100%)"].some(val => val.trim().toLowerCase() === bgInput.trim().toLowerCase()) && (
                                  <button
                                    type="button"
                                    className="px-1.5 py-0.5 text-[13px] font-medium rounded border bg-amber-500 text-white border-amber-550 shadow-sm"
                                  >
                                    ⚙️ 已选自定义色
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Instant generation */}
                            <div className="bg-orange-50/20 p-3 rounded-lg border border-orange-100/40 space-y-2">
                              <span className="text-[14px] text-orange-850 font-normal block pl-1">
                                AI 独创海报背景图生成:
                              </span>
                              <input
                                type="text"
                                value={bgPromptText}
                                onChange={(e) => setBgPromptText(e.target.value)}
                                placeholder="如：White desk with cup of coffee and orange, minimalist 3d"
                                className="w-full px-2.5 py-1.5 border border-orange-100 rounded-lg outline-none text-[12px]"
                              />
                              <button
                                type="button"
                                onClick={handleGenerateImage}
                                disabled={generatingImage}
                                className="w-full py-1.5 bg-[#111] hover:bg-orange-500 text-white font-medium text-[14px] tracking-wider uppercase rounded-lg transition flex items-center justify-center space-x-1"
                              >
                                {generatingImage ? (
                                  <>
                                    <Loader2 className="w-3 animate-spin" />
                                    <span>AI 调色生图中...</span>
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="w-3 h-3" />
                                    <span>一键 AI 生图做背景</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Info helpful card */}
                        <div className="bg-gray-100/50 rounded-xl p-3 flex flex-col space-y-1.5 text-[12px] font-medium text-gray-500">
                          <p className="text-gray-400 font-normal leading-relaxed">
                            💡 提示：点击上方的 “粘贴或上传代码” 功能标签可随时切回精细微调！
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gradient-to-b from-white to-orange-50/20 rounded-2xl p-5 border border-orange-100 shadow-md text-center space-y-4 flex flex-col justify-center items-center py-8 relative overflow-hidden select-none">
                        <div className="absolute -right-8 -top-8 w-24 h-24 rounded-full bg-orange-100/30 blur-2xl"></div>
                        <div className="absolute -left-8 -bottom-8 w-24 h-24 rounded-full bg-amber-100/30 blur-2xl"></div>
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/15 relative">
                          <Sparkles className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-gray-800">登录后直接对话生成 HTML</h3>
                          <p className="text-[13px] text-gray-400 font-medium max-w-xs leading-relaxed">
                            输入页面需求后，大模型会生成完整 HTML，并自动填充到右侧安全沙箱预览。
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={triggerGuestAuthRedirect}
                          className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-medium text-[13px] tracking-wider rounded-xl shadow-md active:scale-95 transition-all flex items-center justify-center space-x-1.5"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>立即登录开始生成</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right controller: High-fidelity Sandboxed Live Preview Switchers */}
            <div className="lg:col-span-6 h-[580px] sm:h-[680px] lg:h-[750px] flex flex-col">
              <div className="bg-white rounded-[32px] p-5 border border-gray-100 shadow-sm flex flex-col h-full overflow-hidden">
                
                {/* Switcher Header */}
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 border-b border-gray-50 pb-3 shrink-0">
                  <div className="flex items-center space-x-2 select-none">
                    <span className="w-3.5 h-3.5 rounded-full bg-orange-500"></span>
                    <h3 className="text-sm font-bold text-gray-800">沙箱预览</h3>
                  </div>

                  {/* Device and Code toggles */}
                  <div className="flex items-center space-x-3 select-none text-xs">
                    {/* Size selector */}
                    <div className="flex bg-gray-100 p-0.5 rounded-lg font-medium">
                      <button
                        onClick={() => setPreviewDevice("mobile")}
                        className={`px-3 py-1 flex items-center space-x-1 rounded-md transition ${
                          previewDevice === "mobile" ? "bg-white text-orange-500 shadow-sm" : "text-gray-400"
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>phone窄屏</span>
                      </button>
                      <button
                        onClick={() => setPreviewDevice("web")}
                        className={`px-3 py-1 flex items-center space-x-1 rounded-md transition ${
                          previewDevice === "web" ? "bg-white text-orange-500 shadow-sm" : "text-gray-400"
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        <span>desktop宽屏</span>
                      </button>
                    </div>

                    {/* Full screen draft preview launcher button */}
                    {previewPaneTab === "preview" && (
                      <button
                        onClick={() => setDraftFullscreen(true)}
                        className="px-3 py-1 bg-orange-50 hover:bg-orange-100 text-orange-600 font-medium rounded-lg transition flex items-center space-x-1"
                        title="进入 1080P 高清全屏预览调试模式"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>全屏预览</span>
                      </button>
                    )}

                    {/* Code view vs Preview view toggle */}
                    <div className="flex bg-gray-100 p-0.5 rounded-lg font-medium">
                      <button
                        onClick={() => setPreviewPaneTab("preview")}
                        className={`px-3 py-1 rounded-md transition ${
                          previewPaneTab === "preview" ? "bg-orange-500 text-white" : "text-gray-400"
                        }`}
                      >
                        视觉预览
                      </button>
                      <button
                        onClick={() => setPreviewPaneTab("code")}
                        className={`px-3 py-1 rounded-md transition ${
                          previewPaneTab === "code" ? "bg-orange-500 text-white" : "text-gray-400"
                        }`}
                      >
                        极速源码
                      </button>
                    </div>
                  </div>
                </div>

                {/* Main Preview Screen */}
                <div 
                  ref={previewContainerRef}
                  className="flex-1 bg-gray-50 rounded-2xl p-4 flex items-center justify-center overflow-hidden relative" 
                  style={{ background: bgInput.startsWith("http") ? `url(${bgInput})` : bgInput, backgroundSize: "cover", backgroundPosition: "center" }}
                >
                  
                  {previewPaneTab === "preview" ? (
                    (() => {
                      const targetWidth = previewDevice === "web" ? 1920 : 1080;
                      const targetHeight = previewDevice === "web" ? 1080 : 1920;
                      // Subtract padding to ensure clear viewport spacing
                      const pad = 24;
                      const availW = Math.max(previewContainerSize.width - pad, 100);
                      const availH = Math.max(previewContainerSize.height - pad, 100);
                      const scaleVal = Math.min(availW / targetWidth, availH / targetHeight, 1);

                      return (
                        <div
                          className="w-full h-full flex items-center justify-center transition-all duration-300 relative group"
                          onMouseEnter={() => setPreviewHoverHint(true)}
                          onMouseLeave={() => setPreviewHoverHint(false)}
                        >
                          
                          {/* Scale Factor and dimensions Badge indicator */}
                          <div className="absolute top-2 right-2 bg-slate-900/85 backdrop-blur-md border border-slate-700/50 text-[14px] text-white/95 px-2.5 py-1 rounded-md font-medium font-mono z-30 select-none shadow-md">
                            画布 {targetWidth}x{targetHeight} (等比缩放: {(scaleVal * 100).toFixed(0)}%)
                          </div>

                          {/* High-fidelity scaled-down preview wrapper with clickable full screen interaction */}
                          <div
                            onClick={() => setDraftFullscreen(true)}
                            className="relative cursor-pointer select-none transition-transform duration-300 hover:shadow-2xl"
                            style={{
                              width: `${targetWidth}px`,
                              height: `${targetHeight}px`,
                              transform: `scale(${scaleVal})`,
                              transformOrigin: "center center",
                              flexShrink: 0,
                            }}
                          >
                            {previewDevice === "mobile" ? (
                              /* iOS 1080p high res phone simulation */
                              <div className="w-full h-full bg-black rounded-[72px] p-6 border-[12px] border-[#222] flex flex-col relative transition-all duration-300 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
                                {/* iOS notch speaker bar */}
                                <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-48 h-8 bg-[#222] rounded-b-2xl z-30 flex justify-between px-6 items-center">
                                  <span className="w-3.5 h-3.5 rounded-full bg-gray-800"></span>
                                  <span className="w-16 h-1.5 bg-gray-900 rounded-full"></span>
                                </div>

                                <div className="flex-1 bg-white rounded-[52px] overflow-hidden relative">
                                  <iframe
                                    id="mobileSandbox"
                                    title="Smart Live Preview"
                                    className="w-full h-full border-none"
                                    srcDoc={(generatingPage && streamingHtmlText) ? streamingHtmlText : rawHtmlText}
                                    sandbox="allow-scripts"
                                  />
                                </div>
                                
                                {/* Home Indicator Bar */}
                                <div className="h-8 flex items-center justify-center">
                                  <div className="w-40 h-2 bg-gray-700/80 rounded-full"></div>
                                </div>
                              </div>
                            ) : (
                              /* PC browser high res 1080p simulation */
                              <div className="w-full h-full bg-white rounded-[32px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.3)] border border-gray-200 flex flex-col transition-all duration-300 overflow-hidden">
                                {/* PC Browser Header info */}
                                <div className="bg-gray-100 border-b border-gray-200 px-6 py-4 flex items-center space-x-3.5 shrink-0">
                                  <div className="flex space-x-2">
                                    <span className="w-4 h-4 rounded-full bg-rose-400 block shadow-inner"></span>
                                    <span className="w-4 h-4 rounded-full bg-amber-400 block shadow-inner"></span>
                                    <span className="w-4 h-4 rounded-full bg-emerald-400 block shadow-inner"></span>
                                  </div>
                                  <div className="flex-1 max-w-xl bg-white border border-gray-200/60 rounded-xl text-base px-4 py-1.5 text-gray-500 block truncate font-mono">
                                    https://preview.yishan.local/live-preview/1080p-high-fidelity-sandbox.html
                                  </div>
                                </div>
                                <div className="flex-1 bg-white overflow-hidden">
                                  <iframe
                                    id="webSandbox"
                                    title="Web Live Grid"
                                    className="w-full h-full border-none"
                                    srcDoc={(generatingPage && streamingHtmlText) ? streamingHtmlText : rawHtmlText}
                                    sandbox="allow-scripts"
                                  />
                                </div>
                              </div>
                            )}

                            {/* Translucent hover overlay only (inside scaled container) */}
                            <div
                              className="absolute inset-0 bg-black transition-all duration-300 rounded-[32px] z-40 pointer-events-none"
                              style={{ opacity: previewHoverHint ? 0.15 : 0 }}
                            ></div>
                          </div>

                          {/* Fullscreen hover hint badge (outside scale, normal size) */}
                          <div
                            onClick={() => setDraftFullscreen(true)}
                            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 transition-all duration-300"
                            style={{
                              opacity: previewHoverHint ? 1 : 0,
                              pointerEvents: previewHoverHint ? "auto" : "none",
                              cursor: "pointer",
                            }}
                          >
                            <div className="bg-orange-600/95 text-white font-medium px-6 py-3.5 rounded-full shadow-2xl flex items-center space-x-2 text-sm leading-none border border-orange-500 whitespace-nowrap">
                              <Maximize2 className="w-4 h-4" />
                              <span>点击进入 1080P 高屏沙箱全屏预览</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    /* Syntax Code representation */
                    <div className="w-full h-full bg-[#f4f4f5] text-gray-800 border border-gray-200/60 rounded-2xl p-5 overflow-auto font-mono text-[13px] leading-relaxed shadow-inner">
                      <div className="flex justify-between items-center border-b border-gray-200 pb-2 mb-3">
                        <span className="text-xs text-orange-600 font-medium">📄 HTML5 自适应代码 (Tailwind inside)</span>
                        <div className="space-x-1 text-[14px]">
                          <button onClick={() => copyToClipboard(rawHtmlText)} className="px-2 py-0.5 bg-gray-200 hover:bg-orange-500 hover:text-white rounded text-gray-700 font-bold transition">复制</button>
                          <button onClick={() => downloadHtmlFile(workTitle, rawHtmlText)} className="px-2 py-0.5 bg-gray-200 hover:bg-orange-500 hover:text-white rounded text-gray-700 font-bold transition">下载</button>
                        </div>
                      </div>
                      <pre className="whitespace-pre-wrap select-text">{rawHtmlText}</pre>
                    </div>
                  )}

                  {generatingPage && previewPaneTab === "preview" && (
                    <>
                      {/* 10% 透明度毛玻璃薄层：让 iframe 渐进渲染可见，但有一层雾化质感 */}
                      <div
                        className="absolute inset-0 z-[80] pointer-events-none rounded-2xl"
                        style={{
                          background: "rgba(255,255,255,0.10)",
                          backdropFilter: "blur(2px)",
                          WebkitBackdropFilter: "blur(2px)",
                        }}
                      />
                      {/* 右上角小角标：进度提示 + 取消按钮（不遮挡 iframe 渲染区域） */}
                      <div className="absolute top-3 right-3 z-[95] flex flex-col items-end gap-1.5 pointer-events-auto">
                        <div className="bg-white/85 backdrop-blur-md ring-1 ring-orange-200/60 rounded-2xl px-3 py-2 shadow-lg flex flex-col items-end gap-1 max-w-[260px]">
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-3 h-3 animate-spin text-orange-500 shrink-0" />
                            <span
                              className="text-[12px] font-medium text-slate-800 transition-opacity duration-500 min-h-[16px]"
                              key={`overlay-${currentCarouselGroup}-${carouselIndex}`}
                            >
                              {currentCarouselText}
                            </span>
                          </div>
                          {typeof streamProgress === "number" && streamProgress > 0 && (
                            <>
                              <div className="text-[10px] text-gray-500">
                                {streamProgress.toLocaleString()} 字节 · {(streamProgress / 1024).toFixed(1)} KB
                              </div>
                              <div className="w-32 h-1 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-300"
                                  style={{ width: `${Math.min(100, Math.log10(streamProgress + 10) * 35)}%` }}
                                />
                              </div>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={cancelPageGeneration}
                            className="text-[11px] text-gray-500 hover:text-red-500 transition"
                          >
                            取消生成
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Helper action box bottom */}
                <div className="mt-3 flex justify-between items-center text-[13px] text-gray-400 shrink-0">
                  <span className="flex items-center space-x-1">
                    <HelpCircle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span>预览中有任何注册都自动记录转化，代码已集成响应式渲染内核。</span>
                  </span>
                  <div className="space-x-2">
                    <button 
                      onClick={() => downloadHtmlFile(workTitle, rawHtmlText)}
                      className="px-3 py-1.5 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 font-medium text-gray-500 rounded-xl transition inline-flex items-center space-x-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>直接下载 HTML 文件</span>
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MY OWN CREATIONS ENGINE WRAPPER */}
        {activeTab === "my-works" && currentUser && (
          <div className={`grid grid-cols-1 ${isCategorySidebarOpen ? "md:grid-cols-[260px_minmax(0,1fr)]" : "md:grid-cols-[64px_minmax(0,1fr)]"} gap-5 animate-in fade-in duration-300 text-gray-800 transition-all`}>
            {/* Collapsible Sidebar (Folders) */}
            <aside className="space-y-3">
              <div className={`bg-white border border-gray-100 shadow-sm transition-all duration-300 overflow-hidden ${isCategorySidebarOpen ? "p-4 rounded-2xl" : "p-2 rounded-2xl"}`}>
                <button
                  type="button"
                  onClick={() => setIsCategorySidebarOpen(prev => !prev)}
                  className={`w-full flex items-center ${isCategorySidebarOpen ? "justify-between" : "justify-center"} px-2 py-2 rounded-xl hover:bg-gray-50 text-gray-600 transition`}
                  title={isCategorySidebarOpen ? "收起分类侧栏" : "展开分类侧栏"}
                >
                  <span className={`items-center gap-2 ${isCategorySidebarOpen ? "flex" : "hidden"}`}>
                    <Folder className="w-4 h-4 text-orange-500" />
                    <span className="text-[13px] font-normal text-gray-800 tracking-tight">我的创作分类</span>
                  </span>
                  {isCategorySidebarOpen ? <PanelLeftClose className="w-4 h-4 text-gray-400" /> : <PanelLeftOpen className="w-4 h-4 text-gray-500" />}
                </button>

                {!isCategorySidebarOpen && (
                  <div className="mt-2 space-y-2">
                    <button
                      type="button"
                      onClick={() => setActiveCategoryId(null)}
                      className={`w-full h-10 rounded-xl flex items-center justify-center transition ${!activeCategoryId ? "bg-orange-50 text-orange-600" : "hover:bg-gray-50 text-gray-400"}`}
                      title="所有作品"
                    >
                      <Folder className="w-4 h-4" />
                    </button>
                    {myCategories.slice(0, 6).map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategoryId(cat.id)}
                        className={`w-full h-10 rounded-xl flex items-center justify-center transition ${activeCategoryId === cat.id ? "bg-orange-50 text-orange-600" : "hover:bg-gray-50 text-gray-400"}`}
                        title={cat.name}
                      >
                        <Folder className="w-4 h-4" />
                      </button>
                    ))}
                    {myCategories.length > 6 && (
                      <button
                        type="button"
                        onClick={() => setIsCategorySidebarOpen(true)}
                        className="w-full h-9 rounded-xl flex items-center justify-center text-[12px] text-gray-400 hover:bg-gray-50 transition"
                        title="查看更多分类"
                      >
                        +{myCategories.length - 6}
                      </button>
                    )}
                  </div>
                )}

                {isCategorySidebarOpen && (
                  <div className="mt-3 space-y-3">
                    {myCategories.length > 0 ? (
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => setActiveCategoryId(null)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-medium transition ${!activeCategoryId ? "bg-orange-50 text-orange-600" : "hover:bg-gray-50 text-gray-500"}`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Folder className="w-4 h-4 shrink-0" />
                            <span className="truncate">所有作品</span>
                          </span>
                          <span className="text-[12px] opacity-70">{allMyWorks.length}</span>
                        </button>

                        {myCategories.map(cat => {
                          const count = allMyWorks.filter(w => w.categoryId === cat.id).length;
                          return (
                            <div key={cat.id} className="flex items-center justify-between group gap-1">
                              <button
                                type="button"
                                onClick={() => setActiveCategoryId(cat.id)}
                                className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-medium transition ${activeCategoryId === cat.id ? "bg-orange-50 text-orange-600" : "hover:bg-gray-50 text-gray-500"}`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <Folder className="w-4 h-4 shrink-0" />
                                  <span className="truncate">{cat.name}</span>
                                </span>
                                <span className="text-[12px] opacity-70 shrink-0">{count}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-50 text-gray-300 hover:text-red-500 rounded-lg transition"
                                title="删除分类"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setNewFolderName("新分类")}
                        className="w-full px-3 py-2.5 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-xl font-medium text-[13px] transition flex items-center justify-center gap-1.5"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>创建分类</span>
                      </button>
                    )}

                    {(myCategories.length > 0 || newFolderName.trim()) && (
                      <div className="pt-3 border-t border-gray-100 space-y-2">
                        <input
                          value={newFolderName}
                          onChange={e => setNewFolderName(e.target.value)}
                          placeholder="新建分类名称"
                          className="w-full px-3 py-2 bg-gray-50 rounded-xl text-[13px] outline-none border border-transparent focus:border-orange-100 transition"
                        />
                        <button
                          type="button"
                          onClick={handleCreateFolder}
                          disabled={folderProcessing || !newFolderName.trim()}
                          className="w-full px-3 py-2 bg-gray-900 hover:bg-orange-500 disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-xl font-medium text-[13px] transition flex items-center justify-center gap-1.5"
                        >
                          {folderProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlusCircle className="w-3.5 h-3.5" />}
                          <span>添加分类</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </aside>

            {/* Main Content (Works) */}
            <div className="min-w-0 space-y-5">
              {/* Header + Statistics */}
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <h2 className="text-xl font-normal text-gray-900 tracking-tight">我的作品库</h2>
                  <p className="text-[13px] text-gray-400 mt-1">
                    {activeCategoryId ? myCategories.find(c => c.id === activeCategoryId)?.name : "全部网页作品"}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[12px] text-gray-500">
                  <span className="px-2.5 py-1 rounded-full bg-white border border-gray-100">作品 {myWorks.length}</span>
                  <span className="px-2.5 py-1 rounded-full bg-white border border-gray-100">总曝光 {myWorks.reduce((sum, work) => sum + work.views, 0)}</span>
                </div>
              </div>

              {/* Works Grid */}
              {myWorks.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {myWorks.map((work) => {
                    const shareUrl = buildWorkShareUrl(work);
                    const ctr = work.views > 0 ? ((work.clicks / work.views) * 100).toFixed(1) + "%" : "0%";
                    const reviewMeta = getContentReviewMeta(work);
                    const ReviewIcon = reviewMeta.icon;
                    const canOpenPublic = (work.contentReviewStatus || "approved") === "approved";
                    const reviewToneClass = reviewMeta.tone === "emerald"
                      ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                      : reviewMeta.tone === "red"
                        ? "bg-red-50 text-red-600 border-red-100"
                        : reviewMeta.tone === "blue"
                          ? "bg-blue-50 text-blue-600 border-blue-100"
                          : "bg-amber-50 text-amber-600 border-amber-100";
                    return (
                      <article
                        key={work.id}
                        onClick={() => {
                          if (canOpenPublic) {
                            openExternalWithBrandLoading(shareUrl);
                          } else {
                            showToast("该作品公开链接尚未审核通过，暂不能对外访问。", "warning");
                          }
                        }}
                        className="bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm flex flex-col group hover:border-orange-100 hover:shadow transition-all duration-200 cursor-pointer"
                      >
                        <div className="relative h-40 shrink-0 overflow-hidden border-b border-gray-100 bg-[#fafafa]">
                          <PCPreviewThumbnail html={work.html} />
                          <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition pointer-events-none"></div>
                          <div className="absolute inset-0 z-20 hidden group-hover:grid grid-cols-2 bg-gray-950/35 backdrop-blur-[1px] transition">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (canOpenPublic) {
                                  openExternalWithBrandLoading(shareUrl);
                                } else {
                                  showToast("该作品公开链接尚未审核通过，暂不能对外访问。", "warning");
                                }
                              }}
                              className="h-full flex flex-col items-center justify-center gap-1.5 text-white text-[13px] font-medium hover:bg-orange-500/75 transition border-r border-white/20"
                            >
                              <ExternalLink className="w-5 h-5" />
                              <span>{canOpenPublic ? "查看外链" : "待审核"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartEditWork(work);
                              }}
                              className="h-full flex flex-col items-center justify-center gap-1.5 text-white text-[13px] font-medium hover:bg-gray-900/80 transition"
                            >
                              <FileCode className="w-5 h-5" />
                              <span>编辑作品</span>
                            </button>
                          </div>
                          <span className="absolute left-3 top-3 bg-white/95 backdrop-blur text-gray-600 px-2.5 py-1 rounded-full text-[12px] font-medium shadow-sm border border-gray-100">
                            {work.category}
                          </span>
                          <div className="absolute right-0 top-0 z-10 w-[66px] rounded-tr-3xl rounded-bl-2xl bg-white/95 backdrop-blur border-l border-b border-orange-100 shadow-sm overflow-hidden text-center">
                            <div className="px-1.5 py-1 border-b border-orange-50">
                              <div className="text-[10px] leading-none text-orange-400 font-bold tracking-wide">浏览</div>
                              <div className="mt-0.5 text-[12px] leading-none font-black text-gray-800 truncate">{work.views}</div>
                            </div>
                            <div className="px-1.5 py-1">
                              <div className="text-[10px] leading-none text-orange-400 font-bold tracking-wide">点击率</div>
                              <div className="mt-0.5 text-[12px] leading-none font-black text-gray-800 truncate">{ctr}</div>
                            </div>
                          </div>
                          {work.hasExternalLinks && (
                            <span className="absolute left-3 bottom-3 bg-amber-50/95 backdrop-blur text-amber-600 px-2 py-0.5 rounded-full text-[11px] font-medium shadow-sm border border-amber-100 flex items-center gap-1" title="检测到作品内包含外部跳转链接">
                              <AlertTriangle className="w-3 h-3" />
                              外链 {work.externalLinkCount || 1}
                            </span>
                          )}
                        </div>

                          <div className="p-3.5 space-y-2.5 flex-1 flex flex-col">
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-normal text-[15px] text-gray-900 tracking-tight leading-snug line-clamp-2" title={work.title}>
                                {work.title}
                              </h4>
                              <span className="text-[12px] text-gray-400 shrink-0">
                                {new Date(work.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-[13px] text-gray-500 leading-relaxed line-clamp-2 min-h-[38px]">
                              {work.description || "暂无作品简介"}
                            </p>
                          </div>

                          <div className={`rounded-2xl border px-3 py-2.5 ${reviewToneClass}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 font-medium text-[12px]">
                                <ReviewIcon className="w-3.5 h-3.5" />
                                {reviewMeta.label}
                              </span>
                              {work.hasExternalLinks && (
                                <span className="inline-flex items-center gap-1 text-[11px]">
                                  <AlertTriangle className="w-3 h-3" />
                                  含外链
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-2 space-y-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded-md bg-white border border-gray-100 text-[11px] text-gray-500 shrink-0">URL</span>
                              <span className="flex-1 truncate text-[12px] text-gray-500" title={shareUrl}>{shareUrl}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(shareUrl);
                                  showToast(`链接复制成功\n推广地址: ${shareUrl}`, "success");
                                }}
                                className="px-2 py-1.5 bg-white hover:bg-orange-50 border border-gray-100 hover:border-orange-100 text-gray-600 hover:text-orange-600 rounded-lg transition flex items-center justify-center gap-1 text-[11px] font-medium"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>复制链接</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (canOpenPublic) {
                                    openExternalWithBrandLoading(shareUrl);
                                  } else {
                                    showToast("该作品公开链接尚未审核通过，暂不能对外访问。", "warning");
                                  }
                                }}
                                className="px-2 py-1.5 bg-white hover:bg-orange-50 border border-gray-100 hover:border-orange-100 text-gray-600 hover:text-orange-600 rounded-lg transition flex items-center justify-center gap-1 text-[11px] font-medium"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>{canOpenPublic ? "打开预览" : "待审核"}</span>
                              </button>
                            </div>
                          </div>


                          <div className="mt-auto pt-2 border-t border-gray-100 flex gap-1.5 select-none text-[11px] font-medium flex-wrap">
                            <select
                              value={work.categoryId || ""}
                              onChange={(e) => { e.stopPropagation(); handleMoveWork(work.id, e.target.value || undefined); }}
                              onClick={(e) => e.stopPropagation()}
                              className="flex-1 min-w-[96px] px-2 py-1.5 bg-gray-50 border border-gray-100 hover:border-gray-200 text-gray-600 rounded-lg outline-none cursor-pointer transition text-[11px]"
                            >
                              <option value="">{work.categoryId ? "移出分类" : "未归入自定义分类"}</option>
                              {myCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>

                            {work.marketStatus === "private" && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleSubmitWorkReview(work.id); }}
                                className="px-2 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-lg transition"
                              >
                                提交审核
                              </button>
                            )}

                            {work.marketStatus === "pending" && (
                              <span className="px-2.5 py-1.5 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
                                审核中
                              </span>
                            )}

                            {work.marketStatus === "approved" && (
                              <span className="px-2.5 py-1.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
                                已进模板库
                              </span>
                            )}

                            {(work.contentReviewStatus === "rejected" || work.contentReviewStatus === "pending") && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleAppealWork(work); }}
                                className="px-2 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition flex items-center gap-1"
                              >
                                <MessageSquareText className="w-3.5 h-3.5" />
                                申诉
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleDeleteWork(work.id, work.isMarket); }}
                              className="px-2 py-1.5 bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition"
                            >
                              删除
                            </button>

                            {work.reviewReason && work.marketStatus === "private" && (
                              <div className="basis-full px-2.5 py-2 bg-red-50 text-red-500 rounded-xl border border-red-100 leading-relaxed break-all">
                                驳回原因：{work.reviewReason}
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white border border-gray-100 rounded-3xl py-16 px-6 text-center shadow-sm">
                  <FileCode className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                  <h3 className="text-[15px] font-normal text-gray-800">当前分类暂无作品</h3>
                  <p className="text-[13px] text-gray-400 mt-1">可以回到发布中心创建或导入第一个网页作品。</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("publish")}
                    className="mt-4 px-4 py-2 bg-gray-900 hover:bg-orange-500 text-white rounded-xl text-[13px] font-medium transition"
                  >
                    前往发布中心
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: WORKS MARKETPLACE */}
        {activeTab === "market" && (
          <div className="space-y-5 animate-in fade-in duration-300 text-gray-800">
            {/* Market header */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div>
                <h2 className="text-xl font-normal text-gray-900 tracking-tight">作品模板库</h2>
                <p className="text-[13px] text-gray-400 mt-1">选择优质网页模板，一键克隆后继续编辑与发布。</p>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-gray-500">
                <span className="px-2.5 py-1 rounded-full bg-white border border-gray-100">模板 {marketWorks.length}</span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-gray-100">推荐 {communityTopRanked.length}</span>
              </div>
            </div>

            {/* Recommended templates */}
            <section className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-orange-500" />
                  <span className="text-[13px] font-normal text-gray-800 tracking-tight">推荐模板</span>
                </div>
                <span className="text-[12px] text-gray-400">按热度与推荐排序</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {communityTopRanked.map((rankWork) => (
                  <button
                    key={rankWork.id}
                    type="button"
                    onClick={() => openWorkPreviewModal(rankWork)}
                    className="bg-gray-50/70 hover:bg-orange-50/60 rounded-2xl p-3 border border-gray-100 hover:border-orange-100 flex items-center gap-3 transition text-left"
                  >
                    <span className="w-7 h-7 rounded-full bg-white border border-gray-100 text-gray-700 flex items-center justify-center font-medium text-[12px] shrink-0">
                      {rankWork.rankOrder}
                    </span>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-normal text-[13px] text-gray-900 truncate" title={rankWork.title}>{rankWork.title}</h4>
                      <p className="text-[12px] text-gray-400 truncate">作者：{rankWork.username}</p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                  </button>
                ))}

                {communityTopRanked.length === 0 && (
                  <div className="md:col-span-3 py-6 text-center text-[13px] text-gray-400">
                    暂无推荐模板。
                  </div>
                )}
              </div>
            </section>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3 justify-between select-none">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {["全部产品", ...categories].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setMarketCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-[13px] font-medium rounded-full border transition-all ${
                      marketCategoryFilter === cat
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-500 border-gray-100 hover:bg-gray-50 hover:border-gray-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:max-w-xs select-text">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Tags className="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  placeholder="搜索模板、作者或描述"
                  value={marketSearchText}
                  onChange={(e) => setMarketSearchText(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-white text-[13px] border border-gray-100 rounded-xl outline-none focus:border-orange-100 transition"
                />
              </div>
            </div>

            {/* Template grid */}
            {marketWorks.length === 0 ? (
              <div className="bg-white border border-gray-100 rounded-3xl py-16 px-6 text-center shadow-sm">
                <FileCode className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                <h3 className="text-[15px] font-normal text-gray-800">暂无匹配模板</h3>
                <p className="text-[13px] text-gray-400 mt-1">可以切换分类或清空搜索关键词后再试。</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {marketWorks.map((work) => {
                  const shareUrl = buildWorkShareUrl(work);
                  const ctr = work.views > 0 ? ((work.clicks / work.views) * 100).toFixed(1) + "%" : "0%";
                  return (
                    <article
                      key={work.id}
                      onClick={() => openExternalWithBrandLoading(shareUrl)}
                      className="bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm flex flex-col group hover:border-orange-100 hover:shadow transition-all duration-200 cursor-pointer"
                    >
                      <div className="relative h-40 shrink-0 overflow-hidden border-b border-gray-100 bg-[#fafafa]">
                        <PCPreviewThumbnail html={work.html} />
                        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition pointer-events-none"></div>
                        <span className="absolute left-3 top-3 bg-white/95 backdrop-blur text-gray-600 px-2.5 py-1 rounded-full text-[12px] font-medium shadow-sm border border-gray-100">
                          {work.category}
                        </span>
                        <div className="absolute right-0 top-0 z-10 w-[66px] rounded-tr-3xl rounded-bl-2xl bg-white/95 backdrop-blur border-l border-b border-orange-100 shadow-sm overflow-hidden text-center">
                          <div className="px-1.5 py-1 border-b border-orange-50">
                            <div className="text-[10px] leading-none text-orange-400 font-bold tracking-wide">浏览</div>
                            <div className="mt-0.5 text-[12px] leading-none font-black text-gray-800 truncate">{work.views}</div>
                          </div>
                          <div className="px-1.5 py-1">
                            <div className="text-[10px] leading-none text-orange-400 font-bold tracking-wide">点击率</div>
                            <div className="mt-0.5 text-[12px] leading-none font-black text-gray-800 truncate">{ctr}</div>
                          </div>
                        </div>
                      </div>

                          <div className="p-3.5 space-y-2.5 flex-1 flex flex-col">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-normal text-[15px] text-gray-900 tracking-tight leading-snug line-clamp-2" title={work.title}>
                              {work.title}
                            </h4>
                            <span className="text-[12px] text-gray-400 shrink-0">
                              {new Date(work.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-[12px] text-gray-400">作者：{work.username}</p>
                          <p className="text-[13px] text-gray-500 leading-relaxed line-clamp-2 min-h-[38px]">
                            {work.description || "暂无模板简介"}
                          </p>
                        </div>


                        <div className="mt-auto pt-2 border-t border-gray-100 grid grid-cols-3 gap-1.5 select-none text-[11px] font-medium">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openWorkPreviewModal(work); }}
                            className="py-1.5 bg-gray-50 hover:bg-orange-50 border border-gray-100 hover:border-orange-100 text-gray-600 hover:text-orange-600 rounded-lg transition flex items-center justify-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>预览</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openExternalWithBrandLoading(shareUrl); }}
                            className="py-1.5 bg-gray-50 hover:bg-orange-50 border border-gray-100 hover:border-orange-100 text-gray-600 hover:text-orange-600 rounded-lg transition flex items-center justify-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>打开</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleCloneFromMarket(work); }}
                            className="py-1.5 bg-gray-900 hover:bg-orange-500 text-white rounded-lg transition flex items-center justify-center gap-1"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>套用</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PROMOTION & REFERRAL ENGINE */}
        {activeTab === "promotion" && currentUser && (
          <div className="space-y-6 animate-in fade-in duration-300 text-xs font-medium text-gray-700">
            {/* Headers banner */}
            <div className="space-y-1">
              <h2 className="text-xl font-normal text-gray-800 tracking-tight">推广返积分收益面板</h2>
              <p className="text-xs text-gray-400">分享注册，利益共赢！不管是其他人从您的分享代码，还是直接借由您的推荐码注册，双方都各自获得大额系统补贴积分！</p>
            </div>

            {/* Highlighted stats panel cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Invite link and description card */}
              <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-4 md:col-span-2">
                <h3 className="text-sm font-normal text-gray-800">1. 分享您的专属推荐凭证</h3>
                
                <div className="bg-orange-50/50 p-5 rounded-2xl border border-orange-100/50 space-y-3">
                  <p className="text-xs text-orange-900 leading-relaxed font-medium">
                    在新用户注册页面上输入您的【推荐用户名码】或【用户识别 ID】完成注册注册，您与新注册用户都可立即取得系统赠送之 <span className="font-medium text-orange-600">{config.inviteRewardPoints}积分</span>！
                  </p>
                  
                  <div className="flex bg-white border border-orange-100 rounded-xl overflow-hidden p-1.5 justify-between items-center">
                    <span className="text-xs font-medium text-gray-700 pl-2">
                      您的专属推荐码 (即用户名)：<span className="text-orange-600 font-medium font-sans text-sm">{currentUser.username}</span>
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(currentUser.username);
                        showToast(`📋 专属推荐用户名码已保存到剪报，现在就去邀请他人！在注册页推荐码输入【${currentUser.username}】即自动绑定。`, "success");
                      }}
                      className="px-4 py-2 bg-[#111] hover:bg-orange-500 text-white font-bold text-[14px] rounded-lg transition"
                    >
                      复制推荐码
                    </button>
                  </div>
                </div>

                {/* Simulated Register url generation with query params */}
                <div className="space-y-2">
                  <span className="text-[12px] text-gray-400 font-medium uppercase tracking-wider pl-1">2. 快速一键推荐注册直达车牌链接 (Promotion URL)</span>
                  <div className="flex bg-gray-50 border border-transparent focus-within:border-orange-100 rounded-2xl p-2 justify-between items-center">
                    <span className="text-[14px] font-mono text-gray-500 pl-2 select-text truncate max-w-md">
                      {buildReferralUrl(currentUser.id)}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(buildReferralUrl(currentUser.id));
                        showToast("📋 超级一键推荐直达链接已拷贝成功！他人访问后注册自动免输推荐码绑定佣金关系。", "success");
                      }}
                      className="px-4 py-2 bg-orange-50 hover:bg-orange-100 text-orange-600 font-medium text-[14px] rounded-lg transition"
                    >
                      复制推荐链接
                    </button>
                  </div>
                </div>
              </div>

              {/* Commission tally details */}
              <div className="bg-[#111] text-white rounded-[32px] p-6 flex flex-col justify-between shadow-lg relative overflow-hidden">
                <div className="absolute right-0 top-0 w-32 h-32 bg-orange-500/10 rounded-full blur-2xl"></div>
                
                <div className="space-y-2">
                  <span className="text-[14px] uppercase font-bold text-orange-400 tracking-widest block">推广佣金账单</span>
                  <h3 className="text-2xl font-black tracking-tight mt-1">
                    累计拉新收益
                  </h3>
                  <p className="text-[14px] text-gray-400 leading-relaxed font-medium">
                    感谢您为一闪·灵光自主发布平台做出的推广建设！佣金随新用户成功登记而自动瞬间发放结算。
                  </p>
                </div>

                <div className="pt-8 space-y-1">
                  <span className="text-[14px] uppercase font-bold text-gray-400">已获得佣金积金</span>
                  <div className="flex items-baseline space-x-1">
                    <span className="text-4xl font-black tracking-tight text-orange-500">{inviteEarnedPoints}</span>
                    <span className="text-xs text-gray-400 font-bold">P</span>
                  </div>
                  <span className="text-[14px] text-gray-400 font-medium">总计成功邀请关联: {myReferrals.length} 人</span>
                </div>
              </div>
            </div>

            {/* Invite list table section */}
            <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-sm font-normal text-gray-800">由我邀请的达人成员及状态</h3>

              {myReferrals.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400 font-medium">
                  您还没有通过专属车牌成功拉到新会员噢。快向他人分发您的推荐码并分享积金红利吧！
                </div>
              ) : (
                <div className="overflow-x-auto text-xs text-gray-600">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-[#fcfbfc] text-gray-400 font-medium uppercase text-[14px] tracking-wider border-b border-gray-50">
                        <th className="py-3 px-4">新加入用户关联ID</th>
                        <th className="py-3 px-4">成员用户名</th>
                        <th className="py-3 px-4">通信关联邮箱</th>
                        <th className="py-3 px-4">返佣奖励</th>
                        <th className="py-3 px-4 text-right">结算时间</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 font-medium">
                      {myReferrals.map((ref) => (
                        <tr key={ref.id} className="hover:bg-gray-50/50">
                          <td className="py-3 px-4 text-gray-400 font-mono text-[14px]">{ref.inviteeId}</td>
                          <td className="py-3 px-4 font-medium text-gray-800">{ref.inviteeName}</td>
                          <td className="py-3 px-4 text-gray-400">{ref.inviteeEmail}</td>
                          <td className="py-3 px-4 font-medium text-emerald-600">+{ref.pointsEarned} P</td>
                          <td className="py-3 px-4 text-right text-gray-400 font-mono text-[13px]">
                            {new Date(ref.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: PROFILE SETTING & DETAILED LOGS */}
        {activeTab === "profile" && currentUser && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-in fade-in duration-300">
            
            {/* Left settings card */}
            <div className="md:col-span-4 space-y-6">
              
              {/* CURRENT PLAN & POINTS BALANCE CARD (套餐及积分余额) */}
              <div className="bg-gradient-to-tr from-gray-900 to-slate-800 rounded-[32px] p-6 text-white shadow-xl space-y-5 relative overflow-hidden group">
                {/* Background ambient lighting */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/10 rounded-full blur-2xl group-hover:bg-orange-500/20 transition-all duration-500"></div>
                
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[14px] font-bold uppercase tracking-widest text-gray-400">当前注册套餐方案</span>
                    <h4 className="text-sm font-black tracking-tight mt-1 items-center flex gap-1.5 text-gray-100">
                      {currentUser?.isPremium ? (
                        <>
                          <span className="text-amber-400">👑</span>
                          <span>尊享创作者套餐 (Premium)</span>
                        </>
                      ) : (
                        <>
                          <span className="text-gray-400">☕</span>
                          <span>普通体验版套餐 (Starter)</span>
                        </>
                      )}
                    </h4>
                  </div>
                  <span className={`px-2.5 py-1 text-[14px] font-medium tracking-wider rounded-full uppercase ${
                    currentUser?.isPremium ? "bg-amber-400/20 text-amber-300 border border-amber-400/30" : "bg-gray-700 text-gray-300 border border-gray-600"
                  }`}>
                    {currentUser?.isPremium ? "Active Pro" : "Basic Trial"}
                  </span>
                </div>

                <div className="pt-2 border-t border-gray-700/60 flex justify-between items-center">
                  <div>
                    <span className="text-[14px] text-gray-400 font-bold">账户可用积分余额</span>
                    <div className="text-2xl font-black tracking-tight text-orange-400 mt-1 flex items-baseline space-x-1">
                      <span>{currentUser?.points || 0}</span>
                      <span className="text-xs font-medium text-gray-350">P</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[14px] text-gray-400 block font-bold">每日用度限额</span>
                    <span className="text-xs font-bold text-gray-200 block mt-1 tracking-tight">1000 P / 无休</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-700/40 space-y-2">
                  <span className="text-[14px] text-gray-400 font-medium block">📦 极速算力扩容 / 尊贵特权订阅</span>
                  <button 
                    onClick={() => setIsPurchaseModalOpen(true)}
                    className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-medium text-[13px] tracking-wide py-3.5 px-4 rounded-xl transition shadow-[0_4px_16px_rgba(249,115,22,0.25)] hover:shadow-[0_6px_20px_rgba(249,115,22,0.35)] active:scale-98 flex items-center justify-center space-x-1.5 cursor-pointer border border-orange-400/20"
                  >
                    <span>✦</span>
                    <span>立即开通/购买特权套餐</span>
                    <span className="text-[14px] bg-white/20 px-1.5 py-0.5 rounded-md font-medium text-white font-mono leading-none">HOT</span>
                  </button>
                  <p className="text-[14px] text-gray-400 text-center font-medium leading-relaxed pt-1">
                    支持开通免费版、专业精英版与尊享旗舰版。享用大模型特权、自定义 Agent 协作。
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-5">
                <div className="text-center space-y-2 pb-4 border-b border-gray-50">
                  <img src={editAvatar || currentUser.avatar} className="w-20 h-20 rounded-full mx-auto object-cover ring-4 ring-orange-100" />
                  <div className="flex items-center justify-center gap-2">
                    <label className="px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-600 font-medium text-[13px] rounded-full cursor-pointer transition">
                      {uploadingAvatar ? "上传中..." : "上传更换头像"}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleUploadAvatar} className="hidden" />
                    </label>
                  </div>
                  <h3 className="text-sm font-black text-gray-800 tracking-tight">{currentUser.username}</h3>
                  <p className="text-[14px] text-gray-400 font-bold uppercase tracking-tight">账户ID: {currentUser.id}</p>
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-4 font-medium text-xs text-gray-700">
                  {profileSuccessMsg && (
                    <div className="p-3 bg-emerald-50 text-emerald-600 text-xs rounded-xl border border-emerald-100 font-medium">
                      {profileSuccessMsg}
                    </div>
                  )}

                  <div>
                    <label className="text-[12px] text-gray-400 font-medium uppercase pl-1">联系电子邮箱</label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                        <Mail className="w-4 h-4" />
                      </span>
                      <input
                        type="email"
                        required
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-gray-50 rounded-xl outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[12px] text-gray-400 font-medium uppercase pl-1">更改安全密码 (留空则不更替)</label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        type="password"
                        placeholder="输入您的精修新密码"
                        value={editPassword}
                        onChange={(e) => setEditPassword(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-gray-50 rounded-xl outline-none placeholder-gray-400 focus:bg-white transition"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      className="w-full py-3 bg-[#111] hover:bg-orange-500 text-white font-medium rounded-2xl transition"
                    >
                      提交并存储个人配置
                    </button>
                  </div>
                </form>
              </div>

              {/* Informative info */}
              <div className="bg-orange-50/50 p-5 rounded-3xl border border-orange-100/50 space-y-2 text-xs text-orange-850 font-medium">
                <span className="font-medium text-[#111] block">✦ 点金积金使用说明书</span>
                <p className="leading-relaxed">
                  大模型每次建站花费仅 {config.pageGenPointsCost} 积分，AI海报生图需要消耗 {config.imageGenPointsCost} 积分。推广新会员注册可以得到大笔积点额度，随时可通过右侧审计您的每笔流水！
                </p>
              </div>
            </div>

            {/* Right Audit Trail PointLogs list */}
            <div className="md:col-span-8 bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-gray-50 pb-3">
                <h3 className="text-sm font-black tracking-tight text-gray-800">名下积分流水审计历史</h3>
                <span className="text-[14px] text-orange-500 font-black tracking-tight">累计 {myLogs.length} 条记录</span>
              </div>

              {myLogs.length === 0 ? (
                <p className="text-center py-10 text-gray-400">尚无任何账目额度记录。</p>
              ) : (
                <div className="space-y-3 max-h-[620px] overflow-y-auto">
                  {myLogs.map((log) => (
                    <div key={log.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100/80 flex justify-between items-center text-xs font-medium text-gray-700">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-0.5 rounded text-[14px] font-medium ${
                            log.amount < 0 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
                          }`}>
                            {log.type === "register" ? "新手注册奖励" : 
                             log.type === "invite" ? "受邀推广返还" : 
                             log.type === "page_gen" ? "大模型智能建站" : 
                             log.type === "image_gen" ? "AI海报生图" : "客服手动校准"}
                          </span>
                          <span className="text-gray-400 text-[14px] font-bold tracking-tight">交易ID: {log.id}</span>
                        </div>
                        <p className="text-gray-800 font-medium">{log.description}</p>
                        <span className="text-gray-400 text-[14px] block font-bold tracking-tight">{new Date(log.createdAt).toLocaleString()}</span>
                      </div>

                      <div className={`text-sm font-black tracking-tight text-right ${log.amount < 0 ? "text-red-500" : "text-emerald-500"}`}>
                        {log.amount > 0 ? `+${log.amount}` : log.amount} P
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        <PurchaseModal
          isOpen={isPurchaseModalOpen}
          onClose={() => setIsPurchaseModalOpen(false)}
          packages={db?.packages || []}
          currentUser={currentUser}
          onPurchase={async (id) => {
            const purchased = await handlePurchasePackage(id);
            if (purchased) {
              setIsPurchaseModalOpen(false);
            }
          }}
        />

      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-gray-100 py-6 text-center text-[14px] text-gray-400 select-none">
        <p>© {new Date().getFullYear()} 一闪·灵光 · YiShan LingGuang</p>
      </footer>

      {/* --- PREVIEW VIEW MODAL FRAME OVERLAY --- */}
      {viewingWork && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] p-6 max-w-4xl w-full h-[85vh] flex flex-col justify-between border border-gray-100 shadow-2xl animate-in zoom-in-95">
            
            {/* Modal header details */}
            <div className="flex justify-between items-center border-b border-gray-50 pb-4">
              <div>
                <h3 className="text-sm font-normal text-gray-800">
                  即时预览体验：<span className="text-orange-600">{viewingWork.title}</span>
                </h3>
                <span className="text-[14px] text-gray-400 font-medium block mt-1">
                  贡献者：{viewingWork.username} · 发布分类：{viewingWork.category} · PV {viewingWork.views} / Clicks {viewingWork.clicks}
                </span>
              </div>

              {/* Viewport switch wrapper */}
              <div className="flex items-center space-x-3 text-xs">
                <div className="flex bg-gray-100 p-0.5 rounded-lg font-medium">
                  <button
                    onClick={() => setPreviewModalDevice("mobile")}
                    className={`px-3 py-1 flex items-center space-x-1 rounded-md transition ${
                      previewModalDevice === "mobile" ? "bg-white text-orange-500 shadow-sm" : "text-gray-400"
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>移动端 iPhone</span>
                  </button>
                  <button
                    onClick={() => setPreviewModalDevice("web")}
                    className={`px-3 py-1 flex items-center space-x-1 rounded-md transition ${
                      previewModalDevice === "web" ? "bg-white text-orange-500 shadow-sm" : "text-gray-400"
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>PC 高清自适应</span>
                  </button>
                </div>

                <button
                  onClick={() => setViewingWork(null)}
                  className="px-3.5 py-1.5 bg-gray-50 hover:bg-gray-100 rounded-lg text-gray-500 font-medium"
                >
                  关闭
                </button>
              </div>
            </div>

            {/* Sandbox Container frame */}
            <div className="flex-1 bg-gray-50 rounded-2xl my-4 flex items-center justify-center p-4 relative" style={{ backgroundImage: `url(${viewingWork.background || 'none'})`, backgroundSize: "cover", backgroundPosition: "center" }}>
              <div className="absolute inset-0 bg-black/10"></div>
              
              <div className="w-full h-full flex items-center justify-center relative z-10">
                {previewModalDevice === "mobile" ? (
                  <div className="w-full max-w-[360px] h-[95%] bg-black rounded-[48px] p-2.5 border-[5px] border-[#222] flex flex-col relative shadow-2xl">
                    <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-28 h-4.5 bg-black rounded-b-2xl z-30 flex items-center justify-center">
                      <span className="w-8 h-1 bg-gray-900 rounded-full"></span>
                    </div>
                    <div className="flex-1 bg-white rounded-[36px] overflow-hidden relative">
                      <iframe
                        id="modalMobileSandbox"
                        title="Smart Preview Phone Mode"
                        className="w-full h-full border-none pb-8"
                        srcDoc={viewingWork.html}
                        sandbox="allow-scripts"
                      />
                      {/* Floating bottom watermark in mobile simulator */}
                      <div className="absolute inset-x-0 bottom-0 bg-gray-50/90 backdrop-blur-sm border-t border-gray-150 py-1 flex items-center justify-center pointer-events-none select-none z-10 shadow-sm text-center">
                        <span className="text-[14px] font-normal tracking-widest text-[#888] uppercase">
                          一闪·灵光平台技术支持
                        </span>
                      </div>
                    </div>
                    <div className="h-5 flex items-center justify-center">
                      <div className="w-24 h-1 bg-gray-300 rounded-full"></div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col border border-gray-100 relative">
                    <div className="bg-gray-50 px-4 py-2 border-b border-gray-100 flex items-center space-x-1.5 shrink-0">
                      <div className="w-2.5 h-2.5 rounded-full bg-rose-400"></div>
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-400"></div>
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-400"></div>
                    </div>
                    <div className="flex-1 relative">
                      <iframe
                        id="modalWebSandbox"
                        title="Smart Preview Web Mode"
                        className="w-full h-full border-none animate-in fade-in pb-10"
                        srcDoc={viewingWork.html}
                        sandbox="allow-scripts"
                      />
                      {/* Floating overlay watermark in web simulator */}
                      <div className="absolute inset-x-0 bottom-0 bg-gray-50/90 backdrop-blur-sm border-t border-gray-150 py-2 flex items-center justify-center pointer-events-none select-none z-10 shadow-md">
                        <span className="text-[14px] font-medium tracking-[0.3em] text-[#888] uppercase">
                          一闪·灵光平台技术支持
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom tools drawer */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-2 pt-2 text-xs font-medium text-gray-500">
              <span className="text-gray-400">
                点击下方按钮可直接把这段高颜值响应式 HTML5 导出，集成埋点和样式包。
              </span>
              <div className="flex items-center space-x-2 select-none">
                <button
                  onClick={() => handleTriggerMockClick(viewingWork)}
                  className="px-4 py-2 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-xl transition"
                >
                  模拟触发页面交互点击 (+1)
                </button>
                <button
                  onClick={() => copyToClipboard(viewingWork.html)}
                  className="px-4 py-2 bg-gray-50 hover:bg-gray-100 rounded-xl transition flex items-center space-x-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>复制 HTML 代码</span>
                </button>
                <button
                  onClick={() => downloadHtmlFile(viewingWork.title, viewingWork.html)}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md transition flex items-center space-x-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>下载源码文件</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* --- DRAFT FULLSCREEN PREVIEW OVERLAY --- */}
      {draftFullscreen && (
        <div className="fixed inset-0 bg-slate-950/98 backdrop-blur-md flex flex-col z-[100] animate-in fade-in duration-200">
          {/* Immersive Modal floating top bar header */}
          <div className="bg-slate-900 border-b border-slate-800 text-white px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0 shadow-lg select-none">
            <div className="flex items-center space-x-3">
              <span className="w-3" style={{ height: "12px" }}>
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500"></span>
                </span>
              </span>
              <div>
                <h3 className="text-sm font-normal tracking-tight flex items-center gap-1.5 text-white">
                  一闪·灵光 1080P 自适应极速流式全屏沙箱
                  <span className="text-[14px] bg-orange-500 text-white px-1.5 py-0.5 rounded-full font-medium">LIVE FRAME</span>
                </h3>
                <p className="text-[14px] text-gray-400 mt-0.5">支持按物理 1080p 超清分辨率及主流智能手机无损模拟调试</p>
              </div>
            </div>

            {/* Dynamic selectors and buttons inside Fullscreen */}
            <div className="flex items-center space-x-4 text-xs font-medium">
              {/* Device switcher */}
              <div className="flex bg-slate-800 p-1 rounded-xl text-slate-300 border border-slate-700/50">
                <button
                  onClick={() => setPreviewDevice("mobile")}
                  className={`px-4 py-1.5 flex items-center space-x-1.5 rounded-lg transition ${
                    previewDevice === "mobile" ? "bg-orange-500 text-white shadow-md" : "hover:text-white"
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>苹果智能机模式 (1080x1920)</span>
                </button>
                <button
                  onClick={() => setPreviewDevice("web")}
                  className={`px-4 py-1.5 flex items-center space-x-1.5 rounded-lg transition ${
                    previewDevice === "web" ? "bg-orange-500 text-white shadow-md" : "hover:text-white"
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                  <span>PC极致宽屏模式 (1920x1080)</span>
                </button>
              </div>

              {/* Close Fullscreen */}
              <button
                onClick={() => setDraftFullscreen(false)}
                className="px-5 py-2.5 bg-rose-500 hover:bg-rose-600 text-white rounded-xl shadow-lg transition flex items-center space-x-1.5 hover:scale-105 active:scale-95"
              >
                <Minimize2 className="w-4 h-4" />
                <span>退出全屏</span>
              </button>
            </div>
          </div>

          {/* Full Screen Interactive Canvas Container */}
          <div className="flex-1 overflow-hidden relative flex items-center justify-center p-6 bg-slate-900/60">
            {/* Background elements to look beautiful */}
            <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-blue-500/5 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />

            <div className="w-full h-full flex items-center justify-center relative z-10 text-gray-900">
              {previewDevice === "mobile" ? (
                /* Dynamic scaled high res mobile viewport */
                <div className="w-full max-w-[360px] sm:max-w-[410px] h-[95%] sm:h-[820px] bg-black rounded-[54px] p-3 border-[6px] border-[#222] flex flex-col relative shadow-2xl transition-all duration-300">
                  <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-32 h-5 bg-black rounded-b-2xl z-30 flex items-center justify-center">
                    <span className="w-9 h-1.5 bg-gray-900 rounded-full"></span>
                  </div>
                  <div className="flex-1 bg-white rounded-[40px] overflow-hidden">
                    <iframe
                      id="modalDraftMobileSandbox"
                      title="Fullscreen Draft Phone Mode"
                      className="w-full h-full border-none"
                      srcDoc={rawHtmlText}
                      sandbox="allow-scripts"
                    />
                  </div>
                  <div className="h-6 flex items-center justify-center">
                    <div className="w-24 h-1 bg-gray-300 rounded-full"></div>
                  </div>
                </div>
              ) : (
                /* True immersive Web Fullscreen display */
                <div className="w-full h-full bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-slate-700/50 transition-all duration-300">
                  <div className="bg-slate-100 flex items-center px-4 py-3 border-b border-slate-200 gap-2 shrink-0 select-none">
                    <div className="flex space-x-1.5 text-slate-400">
                      <span className="w-3 h-3 rounded-full bg-rose-400 block shadow-inner"></span>
                      <span className="w-3 h-3 rounded-full bg-amber-400 block shadow-inner"></span>
                      <span className="w-3 h-3 rounded-full bg-emerald-400 block shadow-inner"></span>
                    </div>
                    <div className="flex-1 max-w-lg bg-white/80 border border-slate-200/60 rounded-lg text-xs px-3 py-1 text-slate-500 block truncate font-mono">
                      https://preview.yishan.local/preview/demo-adaptive-draft-fullscreen-1080p
                    </div>
                  </div>
                  <div className="flex-1 bg-white">
                    <iframe
                      id="modalDraftWebSandbox"
                      title="Fullscreen Draft Web Mode"
                      className="w-full h-full border-none"
                      srcDoc={rawHtmlText}
                      sandbox="allow-scripts"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
    </GlobalDragOverlay>
  );
}

// Default premium aesthetic starting code
function getDefaultStartingCode(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>全新一代智能便携手冲套装 - 极客精品</title>
    <style>
        * { box-sizing: border-box; }
        body { margin: 0; font-family: 'Inter', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif; -webkit-font-smoothing: antialiased; background: #fff7ed; color: #1f2937; }
        .page { min-height: 100vh; padding: 32px 18px; display: flex; align-items: center; justify-content: center; }
        .card { width: min(960px, 100%); background: rgba(255,255,255,.92); border: 1px solid #fed7aa; border-radius: 32px; padding: clamp(28px, 6vw, 64px); box-shadow: 0 24px 70px rgba(234,88,12,.15); }
        .badge { display: inline-flex; padding: 8px 12px; border-radius: 999px; background: #ffedd5; color: #ea580c; font-weight: 700; font-size: 13px; }
        h1 { font-size: clamp(34px, 7vw, 72px); line-height: 1.02; margin: 20px 0 16px; letter-spacing: -0.05em; }
        p { color: #6b7280; font-size: 16px; line-height: 1.8; }
        .cta { display: inline-flex; margin-top: 24px; padding: 14px 22px; border-radius: 18px; background: linear-gradient(135deg,#f97316,#f59e0b); color: #fff; text-decoration: none; font-weight: 800; }
    </style>
</head>
<body class="bg-[#fafafc] text-gray-900 min-h-screen py-10 px-4 flex flex-col justify-center items-center">
    <!-- Main Card adaptive layout -->
    <div class="max-w-md w-full bg-white rounded-[32px] overflow-hidden shadow-[0_12px_44px_rgba(0,0,0,0.04)] border border-gray-100 flex flex-col">
        <!-- Top header image with gorgeous style -->
        <div class="h-60 relative bg-gradient-to-tr from-orange-400 to-amber-500 flex flex-col justify-end p-6 text-white overflow-hidden">
            <div class="absolute inset-0 bg-black/15 z-0"></div>
            <div class="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/10 blur-2xl"></div>
            <span class="relative z-10 text-[14px] px-2.5 py-1 bg-white/20 backdrop-blur-md rounded-full font-normal uppercase tracking-widest self-start mb-2">新品抢跑</span>
            <h2 class="relative z-10 text-2xl font-normal tracking-tight mb-1">一闪·灵光手冲多功能研磨杯</h2>
            <p class="relative z-10 text-xs text-white/95">内置精钢研磨盘、陶瓷防热阀与恒温保冷科技。</p>
        </div>

        <!-- Contents description -->
        <div class="p-6 space-y-6">
            <div class="space-y-2.5">
                <h3 class="text-base font-normal text-[#111]">随时随地，臻享风土之香</h3>
                <p class="text-xs text-gray-400 leading-relaxed font-normal">
                    整合研磨、冲滤、随行杯三体合一。采用极简 iOS 卡片切角设计，精装耐划金属。随时抽取您的风土热度，将咖啡馆安在双肩中随身携带！
                </p>
            </div>

            <!-- Features Grid layout -->
            <div class="grid grid-cols-2 gap-3">
                <div class="bg-orange-50/40 p-3.5 rounded-2xl border border-orange-100 flex flex-col justify-between">
                    <span class="text-[14px] text-orange-600 font-normal uppercase">极速研磨</span>
                    <span class="text-xs font-normal text-gray-800 mt-2">15秒超快研碎</span>
                </div>
                <div class="bg-gray-50 p-3.5 rounded-2xl border border-gray-100 flex flex-col justify-between">
                    <span class="text-[14px] text-gray-500 font-normal uppercase font-normal">持久续航</span>
                    <span class="text-xs font-normal text-gray-800 mt-2">单次充电磨40杯</span>
                </div>
            </div>

            <!-- Interaction Button Trigger -->
            <div class="bg-[#fcfbfc] p-4 rounded-2xl border border-gray-150/60 flex items-center justify-between">
                <div>
                    <span class="text-[14px] text-gray-400 uppercase">公测众筹特惠</span>
                    <div class="flex items-baseline space-x-1">
                        <span class="text-xs text-orange-500 font-normal">¥</span>
                        <span class="text-xl text-orange-500 font-normal">199</span>
                        <span class="text-[14px] text-gray-400 line-through">¥299</span>
                    </div>
                </div>
                <button onclick="alert('恭喜，您的首选手冲杯抢鲜预购关系已在平台注册成功！稍后专人将接手核账并发出首批通知。')" class="bg-orange-500 hover:bg-orange-600 text-white font-normal text-xs px-5 py-2.5 rounded-full shadow-md shadow-orange-500/10 transition active:scale-95">
                    立即一键预约
                </button>
            </div>
        </div>
    </div>
</body>
</html>`;
}
