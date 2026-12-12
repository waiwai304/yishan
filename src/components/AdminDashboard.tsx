import React, { useEffect, useState } from "react";
import { 
  Users, 
  Settings, 
  FolderLock, 
  Coins, 
  ShieldCheck, 
  Trash2, 
  Plus, 
  CheckCircle, 
  Search, 
  ArrowLeft,
  DollarSign, 
  Sliders,
  AlertTriangle,
  MessageSquareText,
  ExternalLink,
  History,
  X,
  FileText
} from "lucide-react";
import { User, Work, PointLog, SystemConfig, Package, WorkReviewLog, AiModelConfig, HtmlSecurityPolicy, ForbiddenWord } from "../types";
import BrandGlyph from "./BrandGlyph";

interface AiGenerationHistoryGroup {
  groupKey: string;
  workId?: string;
  workTitle?: string;
  draftId?: string;
  userId: string;
  username: string;
  providerName?: string;
  modelName?: string;
  status: string;
  totalCount: number;
  successCount: number;
  failedCount: number;
  latestPrompt: string;
  latestResponsePreview: string;
  firstCreatedAt: string;
  latestCreatedAt: string;
}

interface AiGenerationHistoryRecord {
  id: string;
  groupKey: string;
  workId?: string;
  workTitle?: string;
  draftId?: string;
  userId: string;
  username: string;
  promptText: string;
  requestMessages: { role?: string; content?: string }[];
  currentHtml: string;
  generatedHtml: string;
  rawResponse: string;
  providerName?: string;
  modelName?: string;
  pointsCost: number;
  status: string;
  errorMessage?: string;
  createdAt: string;
}

interface AdminDashboardProps {
  db: {
    users: (User & { password?: string })[];
    works: Work[];
    pointLogs: PointLog[];
    config: SystemConfig;
    packages?: Package[];
    aiModels?: AiModelConfig[];
    htmlSecurityPolicy?: HtmlSecurityPolicy;
    workReviewLogs?: WorkReviewLog[];
    forbiddenWords?: ForbiddenWord[];
  };
  onRefresh: () => void;
  onLogout: () => void;
  authedFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  showToast: (text: string, tone?: "success" | "error" | "info" | "warning") => void;
  showConfirm: (options: { title?: string; message: string; confirmText?: string; cancelText?: string; tone?: "success" | "error" | "info" | "warning"; inputLabel?: string; inputPlaceholder?: string; inputValue?: string; inputMultiline?: boolean; onInputChange?: (value: string) => void; onConfirm: () => void; }) => void;
  onLoginAsUser?: (user: User) => void;
}

export default function AdminDashboard({ db, onRefresh, onLogout, authedFetch, showToast, showConfirm, onLoginAsUser }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<"users" | "reviews" | "works" | "points" | "aiHistory" | "config" | "admins" | "packages">("users");
  const [aiHistoryGroups, setAiHistoryGroups] = useState<AiGenerationHistoryGroup[]>([]);
  const [aiHistoryLoading, setAiHistoryLoading] = useState(false);
  const [selectedAiHistoryGroup, setSelectedAiHistoryGroup] = useState<AiGenerationHistoryGroup | null>(null);
  const [aiHistoryRecords, setAiHistoryRecords] = useState<AiGenerationHistoryRecord[]>([]);
  const [aiHistoryDetailLoading, setAiHistoryDetailLoading] = useState(false);
  const [aiHistoryStatusFilter, setAiHistoryStatusFilter] = useState<"all" | "success" | "failed">("all");
  const [aiHistoryKeyword, setAiHistoryKeyword] = useState("");
  const [previewWork, setPreviewWork] = useState<Work | null>(null);
  // 大模型原始返回全屏查看器（避免内嵌滚动块展示不全）
  const [rawResponseViewer, setRawResponseViewer] = useState<{ title: string; content: string } | null>(null);

  // States for dynamic packages management
  const [editingPackageId, setEditingPackageId] = useState<string | null>(null);
  const [showAddPackage, setShowAddPackage] = useState(false);
  const [pkgName, setPkgName] = useState("");
  const [pkgPrice, setPkgPrice] = useState(0);
  const [pkgOriginalPrice, setPkgOriginalPrice] = useState("");
  const [pkgBilling, setPkgBilling] = useState("/月");
  const [pkgPoints, setPkgPoints] = useState(30000);
  const [pkgBadge, setPkgBadge] = useState("");
  const [pkgIsPremium, setPkgIsPremium] = useState(true);
  const [pkgIsRecommended, setPkgIsRecommended] = useState(false);
  const [pkgFeatures, setPkgFeatures] = useState("");

  const handleStartEditPackage = (pkg: Package) => {
    setEditingPackageId(pkg.id);
    setShowAddPackage(false);
    setPkgName(pkg.name);
    setPkgPrice(pkg.price);
    setPkgOriginalPrice(pkg.originalPrice ? String(pkg.originalPrice) : "");
    setPkgBilling(pkg.billing);
    setPkgPoints(pkg.points);
    setPkgBadge(pkg.badge || "");
    setPkgIsPremium(pkg.isPremium);
    setPkgIsRecommended(!!pkg.isRecommended);
    setPkgFeatures(pkg.features.join("\n"));
  };

  const handleSavePackageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) {
      showToast("套餐名称不能为空", "warning");
      return;
    }
    const payload = {
      id: editingPackageId,
      name: pkgName,
      price: Number(pkgPrice),
      originalPrice: pkgOriginalPrice ? Number(pkgOriginalPrice) : undefined,
      billing: pkgBilling,
      points: Number(pkgPoints),
      badge: pkgBadge,
      isPremium: pkgIsPremium,
      isRecommended: pkgIsRecommended,
      features: pkgFeatures.split("\n").map(f => f.trim()).filter(Boolean)
    };

    handleAdminAction("update-package", payload);
    setEditingPackageId(null);
    showToast("套餐升级修改保存成功！", "success");
  };

  const handleAddPackageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) {
      showToast("套餐名称不能为空", "warning");
      return;
    }
    const payload = {
      name: pkgName,
      price: Number(pkgPrice),
      originalPrice: pkgOriginalPrice ? Number(pkgOriginalPrice) : undefined,
      billing: pkgBilling,
      points: Number(pkgPoints),
      badge: pkgBadge,
      isPremium: pkgIsPremium,
      isRecommended: pkgIsRecommended,
      features: pkgFeatures.split("\n").map(f => f.trim()).filter(Boolean)
    };

    handleAdminAction("add-package", payload);
    setShowAddPackage(false);
    
    // reset
    setPkgName("");
    setPkgPrice(0);
    setPkgOriginalPrice("");
    setPkgBilling("/月");
    setPkgPoints(0);
    setPkgBadge("");
    setPkgIsPremium(true);
    setPkgIsRecommended(false);
    setPkgFeatures("");
    showToast("新套餐添加创建完成！已发布到前台套餐阵列。", "success");
  };

  const resetAiModelDraft = () => {
    setEditingAiModelId(null);
    setAiModelDraft({ ...blankAiModel, sortOrder: (db.aiModels || []).length, isDefault: (db.aiModels || []).length === 0 });
  };

  const handleStartEditAiModel = (model: AiModelConfig) => {
    setEditingAiModelId(model.id);
    setAiModelDraft({ ...model, apiKey: "" });
  };

  const handleSaveAiModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiModelDraft.providerName.trim() || !aiModelDraft.baseUrl.trim() || !aiModelDraft.modelName.trim()) {
      showToast("供应商、API 地址和模型名不能为空", "warning");
      return;
    }
    handleAdminAction("save-ai-model", aiModelDraft);
    showToast(editingAiModelId ? "大模型配置已更新" : "大模型配置已新增", "success");
    resetAiModelDraft();
  };

  const handleDeleteAiModel = (model: AiModelConfig) => {
    showConfirm({
      title: "删除大模型配置",
      message: `确定删除【${model.displayName}】吗？删除后前台将无法再选择该模型。`,
      confirmText: "确认删除",
      cancelText: "取消",
      tone: "warning",
      onConfirm: () => {
        handleAdminAction("delete-ai-model", { id: model.id });
        showToast("大模型配置已删除", "success");
      },
    });
  };

  const handleDeletePackage = (id: string, name: string) => {
    showConfirm({
      title: "删除套餐",
      message: `警告：确定要彻底删除套餐【${name}】吗？删除后，用户中心将无法订阅购买该套餐。`,
      confirmText: "确认删除",
      cancelText: "取消",
      tone: "warning",
      onConfirm: () => {
        handleAdminAction("delete-package", { id });
        showToast("套餐删除已成功同步！", "success");
      },
    });
  };
  
  // States for user adjustment
  const [selectedUserForPoints, setSelectedUserForPoints] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState<number>(50);
  const [adjustReason, setAdjustReason] = useState("");

  // States for Add User Modal
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPoints, setNewPoints] = useState(100);
  const [newIsAdmin, setNewIsAdmin] = useState(false);

  // States for Configuration
  const [config, setConfig] = useState<SystemConfig>(db.config);
  const defaultHtmlSecurityPolicy: HtmlSecurityPolicy = {
    isEnabled: true,
    activeMode: "strict",
    strictRules: [],
    looseRules: [],
  };
  const [htmlSecurityPolicy, setHtmlSecurityPolicy] = useState<HtmlSecurityPolicy>(db.htmlSecurityPolicy || defaultHtmlSecurityPolicy);
  const [strictRulesText, setStrictRulesText] = useState(JSON.stringify((db.htmlSecurityPolicy || defaultHtmlSecurityPolicy).strictRules, null, 2));
  const [looseRulesText, setLooseRulesText] = useState(JSON.stringify((db.htmlSecurityPolicy || defaultHtmlSecurityPolicy).looseRules, null, 2));

  // Forbidden word management
  const [newFwWord, setNewFwWord] = useState("");
  const [newFwCategory, setNewFwCategory] = useState("violence");
  const [fwFilterCategory, setFwFilterCategory] = useState<string>("all");
  const [fwSearchQuery, setFwSearchQuery] = useState("");
  const blankAiModel: AiModelConfig = {
    id: "",
    providerName: "DeepSeek",
    displayName: "DeepSeek · deepseek-v4-flash",
    protocol: "openai",
    baseUrl: "https://api.deepseek.com/anthropic",
    modelName: "deepseek-v4-flash",
    maxTokens: 8192,
    pointsCost: 20,
    isEnabled: true,
    isDefault: (db.aiModels || []).length === 0,
    sortOrder: (db.aiModels || []).length,
    apiKey: "",
  };
  const [editingAiModelId, setEditingAiModelId] = useState<string | null>(null);
  const [aiModelDraft, setAiModelDraft] = useState<AiModelConfig>(blankAiModel);
  
  // Search metrics
  const [userQuery, setUserQuery] = useState("");
  const [workQuery, setWorkQuery] = useState("");
  const [logTypeFilter, setLogTypeFilter] = useState<string>("all");
  const [newCatInput, setNewCatInput] = useState("");

  // Pagination & Filters (Users)
  const [userPageSize, setUserPageSize] = useState<number | 'all'>(10);
  const [userCurrentPage, setUserCurrentPage] = useState<number>(1);
  const [userSortDate, setUserSortDate] = useState<'desc' | 'asc'>('desc');
  const [userSortPoints, setUserSortPoints] = useState<'none' | 'desc' | 'asc'>('none');
  const [userFilterRole, setUserFilterRole] = useState<'all' | 'admin' | 'user'>('all');

  // Pagination & Filters (Works)
  const [workPageSize, setWorkPageSize] = useState<number | 'all'>(10);
  const [workCurrentPage, setWorkCurrentPage] = useState<number>(1);
  const [workSortDate, setWorkSortDate] = useState<'desc' | 'asc'>('desc');
  const [workSortMetric, setWorkSortMetric] = useState<'none' | 'views-desc' | 'clicks-desc'>('none');
  const [reviewActionFilter, setReviewActionFilter] = useState<'all' | 'submitted' | 'approved' | 'rejected'>('all');

  // Point Audit Filters (Username search)
  const [pointUsernameQuery, setPointUsernameQuery] = useState("");
  const [pointLogPage, setPointLogPage] = useState(1);
  const pointLogPageSize = 20;

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = newCatInput.trim();
    if (!cleanLabel) return;
    
    const currentCats = db.config.categories || ["智能硬件", "企业服务", "餐饮美食", "创意广告", "其他"];
    if (currentCats.includes(cleanLabel)) {
      showToast("该分类已存在，无需重复添加！", "warning");
      return;
    }
    
    const updated = [...currentCats, cleanLabel];
    handleAdminAction("update-config", { categories: updated });
    setNewCatInput("");
  };

  const handleRemoveCategory = (catToRemove: string) => {
    const currentCats = db.config.categories || ["智能硬件", "企业服务", "餐饮美食", "创意广告", "其他"];
    showConfirm({
      title: "删除分类",
      message: `确定要删除分类“${catToRemove}”吗？删除后，已使用该分类的作品仍然保存在前台，但用户创作或筛选新作品时将无法再选用此分类。`,
      confirmText: "确认删除",
      cancelText: "取消",
      tone: "warning",
      onConfirm: () => {
        const updated = currentCats.filter(c => c !== catToRemove);
        handleAdminAction("update-config", { categories: updated });
      },
    });
  };

  const handleAdminAction = async (action: string, payload: any) => {
    try {
      const res = await authedFetch("/api/db/admin-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload })
      });
      if (!res.ok) throw new Error("后台更新动作执行失败");
      onRefresh();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  const handleAdjustPointsSubmit = (e: React.FormEvent, userId: string) => {
    e.preventDefault();
    if (!adjustReason.trim()) {
      showToast("请填写调整积分的缘由说明！", "warning");
      return;
    }
    handleAdminAction("adjust-points", {
      userId,
      amount: adjustAmount,
      reason: adjustReason
    });
    setSelectedUserForPoints(null);
    setAdjustReason("");
  };

  const handleAddUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newEmail.trim()) {
      showToast("用户名和邮箱不能为空", "warning");
      return;
    }
    handleAdminAction("add-user", {
      username: newUsername,
      email: newEmail,
      password: newPassword || "123456",
      points: newPoints,
      isAdmin: newIsAdmin
    });
    setShowAddUser(false);
    setNewUsername("");
    setNewEmail("");
    setNewPassword("");
    setNewPoints(100);
    setNewIsAdmin(false);
  };

  const handleSaveConfig = () => {
    handleAdminAction("update-config", config);
    showToast("系统核心资费配置保存成功！", "success");
  };

  const handleSaveHtmlSecurityPolicy = () => {
    try {
      const strictRules = JSON.parse(strictRulesText || "[]");
      const looseRules = JSON.parse(looseRulesText || "[]");
      if (!Array.isArray(strictRules) || !Array.isArray(looseRules)) {
        throw new Error("严格/宽松规则必须是 JSON 数组");
      }
      const nextPolicy = { ...htmlSecurityPolicy, strictRules, looseRules };
      setHtmlSecurityPolicy(nextPolicy);
      handleAdminAction("update-html-security-policy", nextPolicy);
      showToast("禁止代码安全策略已保存并生效！", "success");
    } catch (error: any) {
      showToast(error.message || "规则 JSON 格式错误，请检查后再保存。", "error");
    }
  };

  const handleAddForbiddenWord = (e: React.FormEvent) => {
    e.preventDefault();
    const word = newFwWord.trim();
    if (!word) {
      showToast("违禁词不能为空", "warning");
      return;
    }
    const existing = db.forbiddenWords || [];
    if (existing.some((fw) => fw.word === word)) {
      showToast("该违禁词已存在", "warning");
      return;
    }
    handleAdminAction("add-forbidden-word", { word, category: newFwCategory });
    setNewFwWord("");
    showToast(`违禁词「${word}」已添加`, "success");
  };

  const handleDeleteForbiddenWord = (fw: ForbiddenWord) => {
    showConfirm({
      title: "删除违禁词",
      message: `确定删除违禁词「${fw.word}」吗？`,
      confirmText: "删除",
      tone: "warning",
      onConfirm: () => {
        handleAdminAction("delete-forbidden-word", { id: fw.id });
        showToast(`违禁词「${fw.word}」已删除`, "success");
      },
    });
  };

  const handleToggleForbiddenWord = (fw: ForbiddenWord) => {
    handleAdminAction("toggle-forbidden-word", { id: fw.id, isEnabled: !fw.isEnabled });
  };

  const FW_CATEGORY_LABELS: Record<string, string> = {
    violence: "血腥暴力",
    anti_values: "违反社会主义核心价值观",
    pornography: "涉黄",
    gambling: "涉赌",
    drugs: "涉毒",
    other: "其他",
  };
  const FW_CATEGORY_COLORS: Record<string, string> = {
    violence: "bg-red-50 text-red-600 border-red-100",
    anti_values: "bg-orange-50 text-orange-600 border-orange-100",
    pornography: "bg-pink-50 text-pink-600 border-pink-100",
    gambling: "bg-amber-50 text-amber-600 border-amber-100",
    drugs: "bg-purple-50 text-purple-600 border-purple-100",
    other: "bg-gray-50 text-gray-500 border-gray-100",
  };

  // Filter lists with sorting & pagination logic
  // --- 1. FILTER & SORT USERS ---
  let processedUsers = db.users.filter(u => 
    u.username.toLowerCase().includes(userQuery.toLowerCase()) || 
    u.email.toLowerCase().includes(userQuery.toLowerCase())
  );

  // Role filtering
  if (userFilterRole === 'admin') {
    processedUsers = processedUsers.filter(u => u.isAdmin);
  } else if (userFilterRole === 'user') {
    processedUsers = processedUsers.filter(u => !u.isAdmin);
  }

  // Combined sort
  processedUsers.sort((a, b) => {
    if (userSortPoints !== 'none') {
      const diff = userSortPoints === 'desc' ? b.points - a.points : a.points - b.points;
      if (diff !== 0) return diff;
    }
    const tA = new Date(a.createdAt || 0).getTime();
    const tB = new Date(b.createdAt || 0).getTime();
    return userSortDate === 'desc' ? tB - tA : tA - tB;
  });

  // Calculate pages
  const userPageSizeNum = userPageSize === 'all' ? processedUsers.length || 1 : userPageSize;
  const totalUserPages = userPageSize === 'all' ? 1 : (Math.ceil(processedUsers.length / userPageSizeNum) || 1);
  const clampedUserPage = Math.max(1, Math.min(userCurrentPage, totalUserPages));
  const paginatedUsers = processedUsers.slice(
    (clampedUserPage - 1) * userPageSizeNum,
    clampedUserPage * userPageSizeNum
  );


  // --- 2. FILTER & SORT WORKS ---
  let processedWorks = db.works.filter(w => 
    w.title.toLowerCase().includes(workQuery.toLowerCase()) || 
    w.username.toLowerCase().includes(workQuery.toLowerCase())
  );

  // Sorting
  processedWorks.sort((a, b) => {
    if (a.marketStatus === 'pending' && b.marketStatus !== 'pending') return -1;
    if (a.marketStatus !== 'pending' && b.marketStatus === 'pending') return 1;
    if (workSortMetric === 'views-desc') {
      const d = b.views - a.views;
      if (d !== 0) return d;
    } else if (workSortMetric === 'clicks-desc') {
      const d = b.clicks - a.clicks;
      if (d !== 0) return d;
    }
    const tA = new Date(a.createdAt || 0).getTime();
    const tB = new Date(b.createdAt || 0).getTime();
    return workSortDate === 'desc' ? tB - tA : tA - tB;
  });

  const pendingWorks = processedWorks.filter(work => work.marketStatus === 'pending');
  const contentReviewWorks = processedWorks.filter(work => ['pending', 'rejected', 'appealing'].includes(work.contentReviewStatus || 'approved'));
  const contentReviewPendingWorks = contentReviewWorks.filter(work => (work.contentReviewStatus || 'approved') !== 'approved');
  const visibleProcessedWorks = processedWorks.filter(work => work.marketStatus !== 'pending');
  const filteredReviewLogs = (db.workReviewLogs || []).filter((log) => {
    if (reviewActionFilter === 'all') return true;
    return log.action === reviewActionFilter;
  });

  const workPageSizeNum = workPageSize === 'all' ? visibleProcessedWorks.length || 1 : workPageSize;
  const totalWorkPages = workPageSize === 'all' ? 1 : (Math.ceil(visibleProcessedWorks.length / workPageSizeNum) || 1);
  const clampedWorkPage = Math.max(1, Math.min(workCurrentPage, totalWorkPages));
  const paginatedWorks = visibleProcessedWorks.slice(
    (clampedWorkPage - 1) * workPageSizeNum,
    clampedWorkPage * workPageSizeNum
  );


  // --- 3. FILTER POINT LOGS ---
  const filteredLogs = db.pointLogs.filter(log => {
    // 1. Log Type Filter
    if (logTypeFilter !== "all" && log.type !== logTypeFilter) return false;
    // 2. Point Username Filter
    if (pointUsernameQuery.trim() !== '') {
      return log.username.toLowerCase().includes(pointUsernameQuery.toLowerCase());
    }
    return true;
  });
  const totalPointLogPages = Math.max(1, Math.ceil(filteredLogs.length / pointLogPageSize));
  const clampedPointLogPage = Math.max(1, Math.min(pointLogPage, totalPointLogPages));
  const paginatedPointLogs = filteredLogs.slice((clampedPointLogPage - 1) * pointLogPageSize, clampedPointLogPage * pointLogPageSize);

  const loadAiHistoryGroups = async () => {
    setAiHistoryLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("status", aiHistoryStatusFilter);
      if (aiHistoryKeyword.trim()) params.set("keyword", aiHistoryKeyword.trim());
      const res = await authedFetch(`/api/admin/ai-generation-history?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "模型创建历史加载失败");
      setAiHistoryGroups(data.groups || []);
    } catch (error: any) {
      showToast(error.message || "模型创建历史加载失败", "error");
    } finally {
      setAiHistoryLoading(false);
    }
  };

  const loadAiHistoryDetail = async (group: AiGenerationHistoryGroup) => {
    setSelectedAiHistoryGroup(group);
    setAiHistoryDetailLoading(true);
    setAiHistoryRecords([]);
    try {
      const res = await authedFetch(`/api/admin/ai-generation-history/detail?groupKey=${encodeURIComponent(group.groupKey)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "模型创建历史详情加载失败");
      setAiHistoryRecords(data.records || []);
    } catch (error: any) {
      showToast(error.message || "模型创建历史详情加载失败", "error");
    } finally {
      setAiHistoryDetailLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "aiHistory") {
      loadAiHistoryGroups();
    }
  }, [activeTab, aiHistoryStatusFilter]);

  return (
    <div className="min-h-screen bg-[#fafafc] flex">
      {/* Sidebar for iOS minimalist vibe */}
      <div className="w-64 bg-white border-r border-gray-100 flex flex-col justify-between p-6">
        <div>
          {/* Brand header */}
          <div className="flex items-center space-x-3 mb-8">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 shadow-md flex items-center justify-center text-white">
              <BrandGlyph className="w-6 h-6 fill-current" />
            </div>
            <div>
              <h2 className="text-sm font-black text-gray-800 tracking-tight">管理后台</h2>
              <span className="text-[14px] text-gray-400 uppercase tracking-widest font-black">Admin Panel</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            <button
              onClick={() => setActiveTab("users")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "users" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12px_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <Users className="w-4 h-4" />
              <span>用户成员管理 ({db.users.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("reviews")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "reviews" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12px_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>审核中心 ({pendingWorks.length + contentReviewPendingWorks.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("works")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "works" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12px_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>创作作品管理 ({db.works.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("points")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "points" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12px_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <Coins className="w-4 h-4" />
              <span>积分日志 ({db.pointLogs.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("aiHistory")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "aiHistory" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12px_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <History className="w-4 h-4" />
              <span>模型创建历史 ({aiHistoryGroups.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("config")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "config" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12px_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>系统配置</span>
            </button>
            <button
              onClick={() => setActiveTab("admins")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "admins" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12px_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <FolderLock className="w-4 h-4" />
              <span>管理员与权限</span>
            </button>
            <button
              id="admin-packages-nav-btn"
              onClick={() => setActiveTab("packages")}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "packages" 
                  ? "bg-orange-500 text-white shadow-[0_4px_12_rgba(249,115,22,0.15)]" 
                  : "text-gray-500 hover:bg-[#f5f5f7] hover:text-[#1c1c1e]"
              }`}
            >
              <DollarSign className="w-4 h-4" />
              <span>订阅及套餐配置 ({db.packages?.length || 0})</span>
            </button>
          </nav>
        </div>

        {/* Bottom logout toggle */}
        <div className="space-y-2 pt-6 border-t border-gray-50">
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center space-x-2 py-3 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 rounded-xl text-xs font-bold text-gray-500 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>注销退出后台</span>
          </button>
          <p className="text-center text-[14px] text-gray-400 font-bold tracking-widest">AISTUDIO SUPERVISOR v1.0</p>
        </div>
      </div>

      {/* Main Container Area */}
      <div className="flex-1 p-8 overflow-y-auto max-h-screen">
        {/* Users Tab */}
        {activeTab === "users" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-black text-gray-800 tracking-tight">用户成员管理</h1>
                <p className="text-xs text-gray-400 font-semibold mt-1">监督平台全部注册用户，进行充值加分等操作</p>
              </div>
              <button 
                onClick={() => setShowAddUser(true)}
                className="flex items-center space-x-1 px-4 py-2.5 bg-[#111] hover:bg-orange-500 text-white text-xs font-bold rounded-2xl transition shadow-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>录入新测试用户</span>
              </button>
            </div>

            {/* Quick stats grid */}
            <div className="grid grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-[24px] border border-gray-100/60 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[14px] text-gray-400 font-bold uppercase tracking-wider">注册总数</span>
                  <p className="text-2xl font-extrabold text-gray-800 mt-1">{db.users.length} 人</p>
                </div>
                <div className="p-3 bg-blue-50 text-blue-500 rounded-2xl"><Users className="w-5 h-5" /></div>
              </div>
              <div className="bg-white p-5 rounded-[24px] border border-gray-100/60 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[14px] text-gray-400 font-bold uppercase tracking-wider">总流通积金</span>
                  <p className="text-2xl font-extrabold text-gray-800 mt-1">
                    {db.users.reduce((sum, u) => sum + u.points, 0)} P
                  </p>
                </div>
                <div className="p-3 bg-orange-50 text-orange-500 rounded-2xl"><Coins className="w-5 h-5" /></div>
              </div>
            </div>

            {/* User Grid with Search */}
            <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
              <div className="p-5 border-b border-gray-50 flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white text-xs text-gray-600 font-medium select-none">
                {/* Left section: Name search & Filters */}
                <div className="flex flex-col md:flex-row md:items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-xs">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-gray-400">
                      <Search className="w-3.5 h-3.5" />
                    </span>
                    <input
                      type="text"
                      placeholder="输入用户名或电子邮箱搜索..."
                      value={userQuery}
                      onChange={(e) => {
                        setUserQuery(e.target.value);
                        setUserCurrentPage(1); // Reset page size on search
                      }}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-100/50 focus:bg-white text-xs text-gray-700 placeholder-gray-400 rounded-xl outline-none focus:border-orange-300 transition"
                    />
                  </div>

                  {/* Filter elements beside Search bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Sort by Registration date */}
                    <div className="flex items-center space-x-1">
                      <span className="text-[14px] text-gray-400 font-bold uppercase tracking-wider shrink-0">注册日期:</span>
                      <select
                        value={userSortDate}
                        onChange={(e) => {
                          setUserSortDate(e.target.value as any);
                          setUserCurrentPage(1);
                        }}
                        className="bg-gray-50 hover:bg-gray-100 border border-gray-150 rounded-lg px-2 py-1 text-[15px] font-bold text-gray-600 outline-none"
                      >
                        <option value="desc">最新加入第一</option>
                        <option value="asc">最早加入第一</option>
                      </select>
                    </div>

                    {/* Sort by points */}
                    <div className="flex items-center space-x-1">
                      <span className="text-[14px] text-gray-400 font-bold uppercase tracking-wider shrink-0">积分排序:</span>
                      <select
                        value={userSortPoints}
                        onChange={(e) => {
                          setUserSortPoints(e.target.value as any);
                          setUserCurrentPage(1);
                        }}
                        className="bg-gray-50 hover:bg-gray-100 border border-gray-150 rounded-lg px-2 py-1 text-[15px] font-bold text-gray-600 outline-none"
                      >
                        <option value="none">默认 (不限)</option>
                        <option value="desc">积分高至低</option>
                        <option value="asc">积分低至高</option>
                      </select>
                    </div>

                    {/* Role Filter */}
                    <div className="flex items-center space-x-1">
                      <span className="text-[14px] text-gray-400 font-bold uppercase tracking-wider shrink-0">角色等级:</span>
                      <select
                        value={userFilterRole}
                        onChange={(e) => {
                          setUserFilterRole(e.target.value as any);
                          setUserCurrentPage(1);
                        }}
                        className="bg-gray-50 hover:bg-gray-100 border border-gray-150 rounded-lg px-2 py-1 text-[15px] font-bold text-gray-600 outline-none"
                      >
                        <option value="all">不限角色</option>
                        <option value="user">普通会员</option>
                        <option value="admin">超级管理员</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Right section: Results & Paging Limit buttons */}
                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 border-t md:border-t-0 pt-2 md:pt-0">
                  {/* Page Size Switcher buttons */}
                  <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-xl border border-gray-100">
                    <span className="text-[14px] text-gray-400 font-bold px-1.5 uppercase">每页:</span>
                    {[10, 20, 30, "all"].map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          setUserPageSize(size as any);
                          setUserCurrentPage(1);
                        }}
                        className={`px-2 py-0.5 text-[14px] font-extrabold rounded-md transition ${
                          userPageSize === size 
                            ? "bg-white text-orange-600 shadow-sm border border-gray-100" 
                            : "text-gray-400 hover:text-gray-600"
                        }`}
                      >
                        {size === "all" ? "全部" : size}
                      </button>
                    ))}
                  </div>

                  <span className="text-[15px] text-gray-400 font-bold tracking-tight">
                    符合筛选: <strong className="text-gray-700 font-extrabold font-mono">{processedUsers.length}</strong> 项
                  </span>
                </div>
              </div>

              {/* Users Table */}
              <div className="overflow-x-auto text-xs text-gray-600">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-gray-400 uppercase text-[14px] font-black tracking-wider border-b border-gray-50">
                      <th className="py-4 px-6">成员头像/名称</th>
                      <th className="py-4 px-6">通信邮箱</th>
                      <th className="py-4 px-6">持有积分</th>
                      <th className="py-4 px-6">角色权限</th>
                      <th className="py-4 px-6 text-right">操作及模拟代登</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 font-medium">
                    {paginatedUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-gray-50/50">
                        <td className="py-4 px-6 flex items-center space-x-3">
                          <img src={user.avatar} className="w-9 h-9 rounded-full object-cover border border-orange-100" />
                          <div>
                            <p className="font-bold text-gray-800">{user.username}</p>
                            <span className="text-[14px] text-gray-400">ID: {user.id}</span>
                          </div>
                        </td>
                        <td className="py-4 px-6">{user.email}</td>
                        <td className="py-4 px-6 font-bold text-orange-600">{user.points} 积分</td>
                        <td className="py-4 px-6">
                          <span className={`px-2.5 py-1 text-[14px] font-bold rounded-full ${
                            user.isAdmin ? "bg-red-50 text-red-600 border border-red-100" : "bg-gray-50 text-gray-500"
                          }`}>
                            {user.isAdmin ? "超级管理员" : "普通会员"}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right space-x-2">
                          {onLoginAsUser && (
                            <button
                              onClick={() => {
                                showConfirm({
                                  title: "代登入前台",
                                  message: `确认要代登为【${user.username}】并切到普通创作者前台页面吗？`,
                                  confirmText: "确认代登",
                                  cancelText: "取消",
                                  tone: "info",
                                  onConfirm: () => {
                                    onLoginAsUser?.(user);
                                  },
                                });
                              }}
                              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-600 text-[14px] font-black rounded-xl transition inline-flex items-center space-x-1"
                              title="代登此用户前台"
                            >
                              <span>模拟登录</span>
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedUserForPoints(user.id);
                              setAdjustAmount(50);
                            }}
                            className="px-2.5 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-600 text-[14px] font-bold rounded-xl transition"
                          >
                            增减积分
                          </button>
                          <button
                            onClick={() => {
                              showConfirm({
                                title: "删除用户",
                                message: `确定要彻底注销用户【${user.username}】吗？这将同步删除该用户创建的所有页面！`,
                                confirmText: "确认删除",
                                cancelText: "取消",
                                tone: "warning",
                                onConfirm: () => {
                                  handleAdminAction("delete-user", { userId: user.id });
                                },
                              });
                            }}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-xl transition"
                            title="注销账号"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {paginatedUsers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-400 font-bold">
                          暂无符合筛选条件的用户。
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination controls at footer */}
              {totalUserPages > 1 && (
                <div className="p-4 border-t border-gray-50 flex items-center justify-between text-xs text-gray-500 font-bold bg-gray-50/20 select-none">
                  <div className="flex items-center space-x-1">
                    <span>当前显示第</span>
                    <span className="text-gray-800 font-extrabold font-mono">
                    {Math.min((clampedUserPage - 1) * userPageSizeNum + 1, processedUsers.length)} - {Math.min(clampedUserPage * userPageSizeNum, processedUsers.length)}
                    </span>
                    <span>/ 共</span>
                    <span className="text-gray-800 font-extrabold font-mono">{processedUsers.length}</span>
                    <span>条记录</span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      disabled={clampedUserPage === 1}
                      onClick={() => setUserCurrentPage(p => Math.max(1, p - 1))}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-150 bg-white hover:bg-gray-50 text-gray-650 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      上一页
                    </button>
                    
                    {Array.from({ length: totalUserPages }, (_, i) => i + 1).map((idx) => {
                      if (totalUserPages > 6 && Math.abs(idx - clampedUserPage) > 2 && idx !== 1 && idx !== totalUserPages) {
                        if (idx === 2 || idx === totalUserPages - 1) {
                          return <span key={idx} className="px-1 text-gray-300">...</span>;
                        }
                        return null;
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setUserCurrentPage(idx)}
                          className={`w-7 h-7 rounded-lg text-xs font-black transition ${
                            clampedUserPage === idx 
                              ? "bg-orange-500 text-white shadow-sm" 
                              : "border border-gray-100 hover:bg-gray-50 text-gray-500"
                          }`}
                        >
                          {idx}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={clampedUserPage === totalUserPages}
                      onClick={() => setUserCurrentPage(p => Math.min(totalUserPages, p + 1))}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-150 bg-white hover:bg-gray-50 text-gray-650 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      下一页
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Adjust Points Popup Modal */}
        {selectedUserForPoints && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-[32px] p-6 max-w-sm w-full border border-gray-100 shadow-xl space-y-4">
              <h3 className="text-base font-extrabold text-[#1c1c1e]">手动调整用户积分</h3>
              <p className="text-xs text-gray-400">调整账号: {db.users.find(u => u.id === selectedUserForPoints)?.username}</p>
              
              <form onSubmit={(e) => handleAdjustPointsSubmit(e, selectedUserForPoints)} className="space-y-4">
                <div>
                  <label className="text-[14px] font-bold text-gray-400 tracking-wider">调整额度 (支持负数下调)</label>
                  <input
                    type="number"
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(Number(e.target.value))}
                    className="w-full mt-1.5 px-4 py-2.5 bg-gray-50 border border-gray-100 text-sm text-gray-800 font-bold rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[14px] font-bold text-gray-400 tracking-wider">积分变动说明</label>
                  <input
                    type="text"
                    required
                    placeholder="例如：平台运营补偿 / 处罚作弊等"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    className="w-full mt-1.5 px-3 py-2.5 bg-gray-50 border border-gray-100 text-xs text-gray-700 rounded-xl focus:bg-white"
                  />
                </div>
                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={() => setSelectedUserForPoints(null)}
                    className="flex-1 py-2.5 bg-gray-100 text-gray-500 text-xs font-bold rounded-xl"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-orange-500 text-white text-xs font-bold rounded-xl"
                  >
                    确认变动
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add User Modal */}
        {showAddUser && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-[32px] p-8 max-w-md w-full border border-gray-100 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
              <h3 className="text-lg font-black text-gray-800 tracking-tight">手动录入系统新测试用户</h3>
              
              <form onSubmit={handleAddUserSubmit} className="space-y-4">
                <div>
                  <label className="text-[14px] font-bold text-gray-400 tracking-wider uppercase">用户名</label>
                  <input
                    type="text"
                    required
                    placeholder="输入数字或字母，如 tester"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    className="w-full mt-1.5 px-4 py-2.5 bg-gray-50 border border-gray-100 text-xs text-gray-800 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[14px] font-bold text-gray-400 tracking-wider uppercase">关联邮箱</label>
                  <input
                    type="email"
                    required
                    placeholder="tester@example.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full mt-1.5 px-4 py-2.5 bg-gray-50 border border-gray-100 text-xs text-gray-800 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[14px] font-bold text-gray-400 tracking-wider uppercase">初始密码</label>
                  <input
                    type="password"
                    placeholder="留空则默认为 123456"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full mt-1.5 px-4 py-2.5 bg-gray-50 border border-gray-100 text-xs text-gray-800 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[14px] font-bold text-gray-400 tracking-wider uppercase">初始积点 (积分)</label>
                    <input
                      type="number"
                      value={newPoints}
                      onChange={(e) => setNewPoints(Number(e.target.value))}
                      className="w-full mt-1.5 px-4 py-2.5 bg-gray-50 border border-gray-100 text-xs text-gray-800 rounded-xl"
                    />
                  </div>
                  <div className="flex flex-col justify-center">
                    <label className="text-[14px] font-bold text-gray-400 tracking-wider uppercase">超级管理员角色</label>
                    <div className="flex items-center mt-3">
                      <input
                        type="checkbox"
                        checked={newIsAdmin}
                        onChange={(e) => setNewIsAdmin(e.target.checked)}
                        className="w-4.5 h-4.5 text-orange-500 accent-orange-500 rounded border-gray-300"
                      />
                      <span className="text-xs text-gray-600 font-bold ml-2">设为管理员</span>
                    </div>
                  </div>
                </div>

                <div className="flex space-x-2 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAddUser(false)}
                    className="flex-1 py-3 bg-gray-50 text-gray-500 text-xs font-bold rounded-xl hover:bg-gray-100 transition"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-orange-500 text-white text-xs font-bold rounded-xl shadow-md transition hover:bg-orange-600"
                  >
                    一键录入用户
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Reviews Tab */}
        {activeTab === "reviews" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-black text-gray-800 tracking-tight">审核中心</h1>
              <p className="text-[15px] text-gray-400 font-semibold mt-1">集中处理模板市场审核与客户作品公开访问审核。</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-3xl border border-orange-100 p-5 shadow-sm">
                <div className="text-[14px] font-black text-orange-500 uppercase tracking-wider">模板提交审核</div>
                <div className="mt-2 text-3xl font-black text-gray-800">{pendingWorks.length}</div>
                <p className="mt-1 text-[15px] text-gray-400 font-semibold">用户申请进入作品模板库的作品</p>
              </div>
              <div className="bg-white rounded-3xl border border-amber-100 p-5 shadow-sm">
                <div className="text-[14px] font-black text-amber-500 uppercase tracking-wider">公开访问审核</div>
                <div className="mt-2 text-3xl font-black text-gray-800">{contentReviewPendingWorks.length}</div>
                <p className="mt-1 text-[15px] text-gray-400 font-semibold">发布作品、外链作品、申诉复审</p>
              </div>
            </div>

            <section className="bg-white rounded-[28px] border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-black text-gray-800">模板市场审核</h2>
                  <p className="text-[14px] text-gray-400 font-semibold">审核通过后作品进入模板库，并奖励作者积分。</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-orange-50 text-orange-600 text-[13px] font-black border border-orange-100">{pendingWorks.length} 条</span>
              </div>
              <div className="divide-y divide-gray-50">
                {pendingWorks.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 font-semibold">暂无模板待审核作品</div>
                ) : pendingWorks.map((work) => (
                  <div key={work.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-black text-gray-800 truncate">{work.title}</div>
                      <div className="mt-1 text-[14px] text-gray-400 font-semibold">作者：{work.username} · PV {work.views} · CTR {work.views ? ((work.clicks / work.views) * 100).toFixed(1) : 0}%</div>
                      <p className="mt-2 text-[14px] text-gray-500 line-clamp-2">{work.description || "暂无描述"}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => window.open(`/w/${work.shareSlug || work.id}`, "_blank")} className="px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-600 text-[13px] font-black flex items-center gap-1.5"><ExternalLink className="w-3.5 h-3.5" />预览</button>
                      <button onClick={() => { handleAdminAction("approve-work", { workId: work.id }); showToast("模板审核已通过", "success"); }} className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 text-[13px] font-black">通过模板</button>
                      <button onClick={() => showConfirm({ title: "驳回模板审核", message: `确定驳回《${work.title}》进入模板库的申请吗？`, confirmText: "驳回", tone: "warning", onConfirm: () => handleAdminAction("reject-work", { workId: work.id, reason: "模板审核未通过，请优化后重新提交。" }) })} className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-[13px] font-black">驳回</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white rounded-[28px] border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-black text-gray-800">客户作品公开访问审核</h2>
                  <p className="text-[14px] text-gray-400 font-semibold">未通过的作品不会渲染用户 HTML；含外链会显示风险标记。</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-600 text-[13px] font-black border border-amber-100">{contentReviewPendingWorks.length} 条</span>
              </div>
              <div className="divide-y divide-gray-50">
                {contentReviewWorks.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 font-semibold">暂无公开访问待审核作品</div>
                ) : contentReviewWorks.map((work) => (
                  <div key={work.id} className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-gray-800 truncate">{work.title}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[12px] font-black border ${work.contentReviewStatus === 'rejected' ? 'bg-red-50 text-red-600 border-red-100' : work.contentReviewStatus === 'appealing' ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>{work.contentReviewStatus === 'rejected' ? '已驳回' : work.contentReviewStatus === 'appealing' ? '申诉中' : '待公开审核'}</span>
                        {(work.externalLinkCount || 0) > 0 && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 text-[12px] font-black border border-amber-100 flex items-center gap-1"><AlertTriangle className="w-3 h-3" />外链 {work.externalLinkCount}</span>}
                      </div>
                      <div className="mt-1 text-[14px] text-gray-400 font-semibold">作者：{work.username} · 分类：{work.category}</div>
                      <p className="mt-2 text-[14px] text-gray-500 line-clamp-2">{work.contentReviewReason || work.description || "暂无审核说明"}</p>
                      {work.appealText && <p className="mt-2 text-[13px] text-blue-600 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2"><MessageSquareText className="inline w-3.5 h-3.5 mr-1" />申诉：{work.appealText}</p>}
                      {Array.isArray(work.contentReviewFlags) && work.contentReviewFlags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{work.contentReviewFlags.map(flag => <span key={flag} className="px-2 py-0.5 rounded-full bg-gray-50 text-gray-500 text-[12px] border border-gray-100">{flag}</span>)}</div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                      <button onClick={() => window.open(`/w/${work.shareSlug || work.id}`, "_blank")} className="px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-600 text-[13px] font-black flex items-center gap-1.5"><ExternalLink className="w-3.5 h-3.5" />访问状态页</button>
                      <button onClick={() => { handleAdminAction("rescan-content-review", { workId: work.id }); showToast("已重新执行自动扫描", "success"); }} className="px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-600 text-[13px] font-black">重扫</button>
                      <button onClick={() => { handleAdminAction("approve-content-review", { workId: work.id }); showToast("公开访问已开放", "success"); }} className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 text-[13px] font-black">开放公开</button>
                      <button onClick={() => showConfirm({ title: "驳回公开访问", message: `确定驳回《${work.title}》的公开访问吗？`, confirmText: "驳回", tone: "warning", inputLabel: "驳回原因", inputPlaceholder: "请填写驳回原因", inputMultiline: true, onConfirm: () => handleAdminAction("reject-content-review", { workId: work.id, reason: "作品公开访问审核未通过，请修改内容或说明外链用途后申诉。" }) })} className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-[13px] font-black">驳回公开</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Works Tab */}
        {activeTab === "works" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-black text-gray-800 tracking-tight">创作作品管理</h1>
              <p className="text-xs text-gray-400 font-semibold mt-1">监管和维护作品素材与生成的HTML代码，删除涉及虚假等不合规的作品</p>
            </div>

            {/* Works List with search */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-3xl border border-orange-100 p-5 shadow-sm">
                <div className="text-[14px] font-black text-orange-500 uppercase tracking-wider">待审核作品</div>
                <div className="mt-2 text-3xl font-black text-gray-800">{pendingWorks.length}</div>
                <p className="mt-1 text-[15px] text-gray-400 font-semibold">优先处理用户刚提交的模板审核请求</p>
              </div>
              <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm">
                <div className="text-[14px] font-black text-gray-400 uppercase tracking-wider">其他作品</div>
                <div className="mt-2 text-3xl font-black text-gray-800">{visibleProcessedWorks.length}</div>
                <p className="mt-1 text-[15px] text-gray-400 font-semibold">非待审核作品，支持模板/推荐管理</p>
              </div>
              <div className="bg-white rounded-3xl border border-emerald-100 p-5 shadow-sm">
                <div className="text-[14px] font-black text-emerald-500 uppercase tracking-wider">已通过模板</div>
                <div className="mt-2 text-3xl font-black text-gray-800">{db.works.filter(work => work.marketStatus === 'approved' && work.isMarket).length}</div>
                <p className="mt-1 text-[15px] text-gray-400 font-semibold">当前在作品模板库中对外展示</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
              <div className="p-5 border-b border-gray-50 flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white text-xs text-gray-600 font-medium select-none">
                {/* Search & Filters */}
                <div className="flex flex-col md:flex-row md:items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-xs">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-gray-400">
                      <Search className="w-3.5 h-3.5" />
                    </span>
                    <input
                      type="text"
                      placeholder="输入作品标题或创作者名称搜索..."
                      value={workQuery}
                      onChange={(e) => {
                        setWorkQuery(e.target.value);
                        setWorkCurrentPage(1); // Reset page size on search
                      }}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-100/50 focus:bg-white text-xs text-gray-700 placeholder-gray-400 rounded-xl outline-none focus:border-orange-300 transition"
                    />
                  </div>

                  {/* Sorter selectors */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Sort by publish date */}
                    <div className="flex items-center space-x-1">
                      <span className="text-[14px] text-gray-400 font-bold uppercase tracking-wider shrink-0">发布时间:</span>
                      <select
                        value={workSortDate}
                        onChange={(e) => {
                          setWorkSortDate(e.target.value as any);
                          setWorkCurrentPage(1);
                        }}
                        className="bg-gray-50 hover:bg-gray-100 border border-gray-150 rounded-lg px-2 py-1 text-[15px] font-bold text-gray-600 outline-none"
                      >
                        <option value="desc">最新发布第一</option>
                        <option value="asc">最早发布第一</option>
                      </select>
                    </div>

                    {/* Sort by stats */}
                    <div className="flex items-center space-x-1">
                      <span className="text-[14px] text-gray-400 font-bold uppercase tracking-wider shrink-0">数据排序:</span>
                      <select
                        value={workSortMetric}
                        onChange={(e) => {
                          setWorkSortMetric(e.target.value as any);
                          setWorkCurrentPage(1);
                        }}
                        className="bg-gray-50 hover:bg-gray-100 border border-gray-150 rounded-lg px-2 py-1 text-[15px] font-bold text-gray-600 outline-none"
                      >
                        <option value="none">默认 (不限)</option>
                        <option value="views-desc">按浏览量从高到低</option>
                        <option value="clicks-desc">按点击数量从高到低</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Right capacity selection and totals */}
                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 border-t md:border-t-0 pt-2 md:pt-0">
                  {/* Page Size options */}
                  <div className="flex items-center space-x-1 bg-gray-50 p-1 rounded-xl border border-gray-100">
                    <span className="text-[14px] text-gray-400 font-bold px-1.5 uppercase">每页:</span>
                    {[10, 20, 30, "all"].map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          setWorkPageSize(size as any);
                          setWorkCurrentPage(1);
                        }}
                        className={`px-2 py-0.5 text-[14px] font-extrabold rounded-md transition ${
                          workPageSize === size 
                            ? "bg-white text-orange-600 shadow-sm border border-gray-100" 
                            : "text-gray-400 hover:text-gray-600"
                        }`}
                      >
                        {size === "all" ? "全部" : size}
                      </button>
                    ))}
                  </div>

                  <span className="text-[15px] text-gray-400 font-bold tracking-tight">
                    其他作品: <strong className="text-gray-700 font-extrabold font-mono">{visibleProcessedWorks.length}</strong> 项
                  </span>
                </div>
              </div>

              {pendingWorks.length > 0 && (
                <div className="px-5 pt-5 pb-2 border-b border-orange-50 bg-orange-50/30">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-black text-orange-700 tracking-tight">待审核作品</h3>
                      <p className="text-[15px] text-orange-500 font-semibold mt-0.5">优先处理用户刚提交的模板作品</p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white border border-orange-100 text-orange-600 text-[15px] font-black">
                      {pendingWorks.length} 条待审核
                    </span>
                  </div>
                  <div className="space-y-2">
                    {pendingWorks.map((work) => (
                      <div key={work.id} className="bg-white border border-orange-100 rounded-2xl p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-black text-gray-800 truncate">{work.title}</div>
                          <div className="text-[15px] text-gray-400 mt-1">作者：{work.username} · 分类：{work.category || "未分类"}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewWork(work)}
                            className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-xl transition text-[15px] font-black"
                          >
                            预览
                          </button>
                          <button
                            onClick={() => handleAdminAction("approve-work", { workId: work.id })}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-xl transition text-[15px] font-black"
                          >
                            审核通过
                          </button>
                          <button
                            onClick={() => {
                              let draftReason = "";
                              showConfirm({
                                title: "驳回作品",
                                message: `请填写作品【${work.title}】的驳回原因，保存后会回显给用户。`,
                                confirmText: "确认驳回",
                                cancelText: "取消",
                                tone: "warning",
                                inputLabel: "驳回原因",
                                inputPlaceholder: "请输入具体驳回原因，例如：封面信息不足，请补充卖点说明",
                                inputValue: "",
                                inputMultiline: true,
                                onInputChange: (value) => {
                                  draftReason = value;
                                },
                                onConfirm: () => {
                                  const reason = draftReason.trim();
                                  if (!reason) {
                                    showToast("请先填写驳回原因。", "warning");
                                    return;
                                  }
                                  handleAdminAction("reject-work", { workId: work.id, reason });
                                },
                              });
                            }}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-xl transition text-[15px] font-black"
                          >
                            驳回
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Table */}
              <div className="overflow-x-auto text-xs text-gray-600">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-gray-400 uppercase text-[14px] font-black tracking-wider border-b border-gray-50">
                      <th className="py-4 px-6">作品缩略/标题</th>
                      <th className="py-4 px-6">作者名称</th>
                      <th className="py-4 px-6">垂直分类</th>
                      <th className="py-4 px-6">浏览与点击量</th>
                      <th className="py-4 px-6">推广市场状态</th>
                      <th className="py-4 px-6 text-right">后台操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 font-medium">
                    {paginatedWorks.filter((work) => work.marketStatus !== "pending").map((work) => (
                      <tr key={work.id} className="hover:bg-gray-50/50">
                        <td className="py-4 px-6">
                          <div className="flex items-center space-x-3">
                            <div 
                              className="w-10 h-10 rounded-xl bg-cover bg-center shrink-0 border border-gray-100" 
                              style={{ backgroundImage: `url(${work.background || 'none'})`, background: !work.background.startsWith('http') ? work.background : undefined }}
                            />
                            <div>
                              <p className="font-bold text-gray-850">{work.title}</p>
                              <p className="text-[14px] text-gray-400 truncate max-w-xs">{work.description}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-gray-800">{work.username}</td>
                        <td className="py-4 px-6">
                          <span className="px-2.5 py-1 bg-gray-50 border border-gray-100 text-gray-600 text-[14px] font-bold rounded-lg">
                            {work.category || "未分类"}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-gray-500 font-mono">
                          浏览 {work.views} 次 / 点击 {work.clicks} 次
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex flex-col items-start gap-1.5">
                            <span className={`px-2.5 py-1 text-[14px] font-bold rounded-full ${
                              work.marketStatus === "approved"
                                ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                                : work.marketStatus === "pending"
                                  ? "bg-amber-50 text-amber-600 border border-amber-100"
                                  : work.isMarket
                                    ? "bg-orange-50 text-orange-600 border border-orange-100"
                                    : "bg-gray-50 text-gray-400"
                            }`}>
                              {work.marketStatus === "approved"
                                ? "已通过审核 / 模板库展示"
                                : work.marketStatus === "pending"
                                  ? "待审核"
                                  : work.isMarket
                                    ? "已投放市场"
                                    : "由作者私藏"}
                            </span>
                            <span className={`px-2.5 py-1 text-[14px] font-bold rounded-full ${
                              work.recommended ? "bg-orange-50 text-orange-600 border border-orange-100" : "bg-gray-50 text-gray-400"
                            }`}>
                              {work.recommended ? "首页推荐模板" : "普通模板"}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setPreviewWork(work)}
                              className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-xl transition text-[14px] font-black"
                            >
                              预览
                            </button>
                            {work.marketStatus === "pending" && (
                              <button
                                onClick={() => handleAdminAction("approve-work", { workId: work.id })}
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-xl transition text-[14px] font-black"
                              >
                                审核通过
                              </button>
                            )}
                            {work.marketStatus === "pending" && (
                              <button
                                onClick={() => {
                                  let draftReason = "";
                                  showConfirm({
                                    title: "驳回作品",
                                    message: `请填写作品【${work.title}】的驳回原因，保存后会回显给用户。`,
                                    confirmText: "确认驳回",
                                    cancelText: "取消",
                                    tone: "warning",
                                    inputLabel: "驳回原因",
                                    inputPlaceholder: "请输入具体驳回原因，例如：封面信息不足，请补充卖点说明",
                                    inputValue: "",
                                    inputMultiline: true,
                                    onInputChange: (value) => {
                                      draftReason = value;
                                    },
                                    onConfirm: () => {
                                      const reason = draftReason.trim();
                                      if (!reason) {
                                        showToast("请先填写驳回原因。", "warning");
                                        return;
                                      }
                                      handleAdminAction("reject-work", { workId: work.id, reason });
                                    },
                                  });
                                }}
                                className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-xl transition text-[14px] font-black"
                              >
                                驳回
                              </button>
                            )}
                            <button
                              onClick={() => handleAdminAction("set-work-template", { workId: work.id, enabled: !work.isMarket })}
                              className="px-2.5 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-xl transition text-[14px] font-black"
                            >
                              {work.isMarket ? "取消模板" : "设为模板"}
                            </button>
                            <button
                              onClick={() => handleAdminAction("set-work-recommended", { workId: work.id, enabled: !work.recommended })}
                              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition text-[14px] font-black"
                            >
                              {work.recommended ? "取消推荐" : "设为推荐"}
                            </button>
                            {work.recommended && (
                              <div className="flex items-center gap-1">
                                <span className="text-[12px] text-gray-400">排行</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={99}
                                  value={work.rankOrder || 0}
                                  onChange={(e) => handleAdminAction("set-rank-order", { workId: work.id, rankOrder: Number(e.target.value) || 0 })}
                                  className="w-12 px-1.5 py-1 border border-gray-200 rounded-md text-center text-[13px] outline-none focus:border-orange-400"
                                  title="排行序号：1/2/3，0=不参与排行"
                                />
                              </div>
                            )}
                            <button
                              onClick={() => {
                                showConfirm({
                                  title: "删除作品",
                                  message: `确定要彻底删除该作品【${work.title}】吗？这将无法撤回。`,
                                  confirmText: "确认删除",
                                  cancelText: "取消",
                                  tone: "warning",
                                  onConfirm: () => {
                                    handleAdminAction("delete-work", { workId: work.id });
                                  },
                                });
                              }}
                              className="px-2.5 py-1.5 text-red-500 hover:bg-red-50 rounded-xl transition text-[14px] font-black"
                            >
                              删除
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {paginatedWorks.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-400 font-bold">
                          暂无符合筛选条件的作品页面。
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Works Pagination Footer */}
              {totalWorkPages > 1 && (
                <div className="p-4 border-t border-gray-50 flex items-center justify-between text-xs text-gray-500 font-bold bg-gray-50/20 select-none">
                  <div className="flex items-center space-x-1">
                    <span>当前显示第</span>
                    <span className="text-gray-800 font-extrabold font-mono">
                    {Math.min((clampedWorkPage - 1) * workPageSizeNum + 1, visibleProcessedWorks.length)} - {Math.min(clampedWorkPage * workPageSizeNum, visibleProcessedWorks.length)}
                    </span>
                    <span>/ 共</span>
                    <span className="text-gray-800 font-extrabold font-mono">{visibleProcessedWorks.length}</span>
                    <span>条记录</span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      disabled={clampedWorkPage === 1}
                      onClick={() => setWorkCurrentPage(p => Math.max(1, p - 1))}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-150 bg-white hover:bg-gray-50 text-gray-650 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      上一页
                    </button>
                    
                    {Array.from({ length: totalWorkPages }, (_, i) => i + 1).map((idx) => {
                      if (totalWorkPages > 6 && Math.abs(idx - clampedWorkPage) > 2 && idx !== 1 && idx !== totalWorkPages) {
                        if (idx === 2 || idx === totalWorkPages - 1) {
                          return <span key={idx} className="px-1 text-gray-300">...</span>;
                        }
                        return null;
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setWorkCurrentPage(idx)}
                          className={`w-7 h-7 rounded-lg text-xs font-black transition ${
                            clampedWorkPage === idx 
                              ? "bg-orange-500 text-white shadow-sm" 
                              : "border border-gray-100 hover:bg-gray-50 text-gray-500"
                          }`}
                        >
                          {idx}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={clampedWorkPage === totalWorkPages}
                      onClick={() => setWorkCurrentPage(p => Math.min(totalWorkPages, p + 1))}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-150 bg-white hover:bg-gray-50 text-gray-655 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      下一页
                    </button>
                  </div>
                </div>
              )}

              <div className="border-t border-gray-50 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-gray-800 tracking-tight">审核历史</h3>
                    <p className="text-[15px] text-gray-400 font-semibold mt-0.5">保留作品提交、通过、驳回记录，形成完整审核闭环</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={reviewActionFilter}
                      onChange={(e) => setReviewActionFilter(e.target.value as any)}
                      className="bg-gray-50 border border-gray-100 rounded-xl px-3 py-1.5 text-[15px] font-bold text-gray-600 outline-none"
                    >
                      <option value="all">全部记录</option>
                      <option value="submitted">只看提交</option>
                      <option value="approved">只看通过</option>
                      <option value="rejected">只看驳回</option>
                    </select>
                    <span className="px-3 py-1 rounded-full bg-gray-50 border border-gray-100 text-gray-500 text-[15px] font-black">
                      {filteredReviewLogs.length} 条记录
                    </span>
                  </div>
                </div>
                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                  {filteredReviewLogs.slice(0, 20).map((log) => (
                    <div key={log.id} className="rounded-2xl border border-gray-100 bg-gray-50/60 p-4 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-black text-gray-800 truncate">
                          <a
                            href={`/w/${log.workId ? (db.works.find(work => work.id === log.workId)?.shareSlug || log.workId) : ''}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-orange-600 transition"
                          >
                            {log.workTitle}
                          </a>
                        </div>
                        <div className="text-[15px] text-gray-400 mt-1">
                          作者：{log.username}
                          {log.adminUsername ? ` · 管理员：${log.adminUsername}` : ''}
                        </div>
                        {log.reason && (
                          <div className="mt-2 text-[15px] text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 break-all">
                            原因：{log.reason}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className={`px-2.5 py-1 rounded-full text-[14px] font-black ${
                          log.action === 'approved'
                            ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                            : log.action === 'rejected'
                              ? 'bg-amber-50 text-amber-600 border border-amber-100'
                              : 'bg-blue-50 text-blue-600 border border-blue-100'
                        }`}>
                          {log.action === 'approved' ? '审核通过' : log.action === 'rejected' ? '审核驳回' : '提交审核'}
                        </div>
                        <div className="text-[14px] text-gray-400 font-mono mt-2">{new Date(log.createdAt).toLocaleString()}</div>
                      </div>
                    </div>
                  ))}
                  {(db.workReviewLogs || []).length === 0 && (
                    <div className="py-8 text-center text-gray-400 font-bold text-sm">暂无审核历史记录</div>
                  )}
                </div>
              </div>
            </div>

            {/* Display Category Configuration Block */}
            <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm p-6 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-3 border-b border-gray-50 font-medium">
                <div>
                  <h3 className="text-sm font-black text-gray-800 tracking-tight flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500 block animate-[pulse_2s_infinite]"></span>
                    前台创作展示分类管理
                  </h3>
                  <p className="text-[15px] text-gray-400 font-semibold mt-0.5">
                    配置前台创作者在 AI 智绘创作、作品库筛选和创意模板中心看到的可选垂直分类
                  </p>
                </div>
                <span className="text-[14px] font-bold text-gray-450 bg-gray-50 border border-gray-100 px-2.5 py-1 rounded-full shrink-0">
                  当前共 {(db.config.categories || ["智能硬件", "企业服务", "餐饮美食", "创意广告", "其他"]).length} 个可选分类
                </span>
              </div>

              {/* Tag Selection Grid */}
              <div className="flex flex-wrap gap-2 py-1 font-medium bg--">
                {(db.config.categories || ["智能硬件", "企业服务", "餐饮美食", "创意广告", "其他"]).map((cat) => (
                  <div 
                    key={cat} 
                    className="flex items-center space-x-1 px-3 py-1.5 bg-orange-50/50 border border-orange-100 text-orange-600 rounded-xl font-bold text-[15px] group"
                  >
                    <span>{cat}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(cat)}
                      className="text-orange-400 hover:text-orange-600 transition pl-1.5 font-bold text-xs"
                      title={`删除分类 ${cat}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
                {(db.config.categories || ["智能硬件", "企业服务", "餐饮美食", "创意广告", "其他"]).length === 0 && (
                  <div className="text-[15px] text-gray-400 font-medium py-2">
                    暂无可过滤分类。
                  </div>
                )}
              </div>

              {/* Add category form */}
              <form onSubmit={handleAddCategory} className="flex gap-2.5 max-w-sm pt-1 font-medium">
                <input
                  type="text"
                  placeholder="增新门类 (例: 数字科技)"
                  value={newCatInput}
                  onChange={(e) => setNewCatInput(e.target.value)}
                  className="flex-1 px-3.5 py-2 bg-gray-50 border border-gray-150 outline-none rounded-xl text-xs text-gray-700 placeholder-gray-400 font-semibold focus:bg-white focus:border-orange-300 transition"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-orange-500 font-bold text-xs text-white rounded-xl transition flex items-center space-x-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>添加分类</span>
                </button>
              </form>
            </div>

          </div>
        )}

        {/* Dynamic System Config Tab */}
        {activeTab === "config" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-black text-gray-800 tracking-tight">系统配置</h1>
              <p className="text-xs text-gray-400 font-semibold mt-1">资费参数、安全策略、违禁词审核与大模型配置</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">

            {/* Left Column: 资费 + HTML安全策略 + AI全局提示词 + 保存 */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6 font-medium">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">新手首登赠送额度 (积分)</label>
                  <input
                    type="number"
                    value={config.initialPoints}
                    onChange={(e) => setConfig({ ...config, initialPoints: Number(e.target.value) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">新注册会员一开户即可取得的使用余额。</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">大模型页面生成资费 (次/积点)</label>
                  <input
                    type="number"
                    value={config.pageGenPointsCost}
                    onChange={(e) => setConfig({ ...config, pageGenPointsCost: Number(e.target.value) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">用户消耗积分生成完整前端代码的扣费基准。</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">AI海报生图扣减资费 (张/积分)</label>
                  <input
                    type="number"
                    value={config.imageGenPointsCost}
                    onChange={(e) => setConfig({ ...config, imageGenPointsCost: Number(e.target.value) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">AI 绘制宣传海报的单张积点成本。</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">邀请新推荐人返点额度 (积分)</label>
                  <input
                    type="number"
                    min="0"
                    value={config.inviteRewardPoints}
                    onChange={(e) => setConfig({ ...config, inviteRewardPoints: Math.max(0, Number(e.target.value)) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">用户通过车牌推荐人码获得推荐关联，双方各得积分返还。</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">发布作品奖励 (积分)</label>
                  <input
                    type="number"
                    min="0"
                    value={config.publishWorkRewardPoints ?? 0}
                    onChange={(e) => setConfig({ ...config, publishWorkRewardPoints: Math.max(0, Number(e.target.value)) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">用户直接发布原创作品时获得奖励；从模板库套用生成的作品不重复奖励。</p>
                </div>

                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#f5f5f7]/60">
                  <div>
                    <label className="text-xs font-bold text-gray-400 tracking-wider block">作品发布审核开关</label>
                    <p className="text-[14px] text-gray-400 mt-1">开启后，新发布/编辑的作品需管理员审核通过才能公开访问；关闭后，作品发布即自动通过并公开。</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, contentReviewEnabled: !config.contentReviewEnabled })}
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition shrink-0 ${config.contentReviewEnabled !== false ? "bg-emerald-500" : "bg-gray-300"}`}
                  >
                    <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${config.contentReviewEnabled !== false ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">提交模板审核扣费 (积分)</label>
                  <input
                    type="number"
                    min="0"
                    value={config.submitTemplateReviewCost ?? 0}
                    onChange={(e) => setConfig({ ...config, submitTemplateReviewCost: Math.max(0, Number(e.target.value)) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">普通用户将作品提交进入作品模板库审核时扣减的积分，0 表示免费提交。</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">模板审核通过奖励 (积分)</label>
                  <input
                    type="number"
                    min="0"
                    value={config.templateApprovedRewardPoints ?? 5}
                    onChange={(e) => setConfig({ ...config, templateApprovedRewardPoints: Math.max(0, Number(e.target.value)) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">管理员通过模板审核并上架作品模板库后，奖励给作品作者的积分。</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">使用模板库作品扣费 (积分)</label>
                  <input
                    type="number"
                    min="0"
                    value={config.marketTemplateUseCost ?? 0}
                    onChange={(e) => setConfig({ ...config, marketTemplateUseCost: Math.max(0, Number(e.target.value)) })}
                    className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                  />
                  <p className="text-[14px] text-gray-400 mt-1">用户一键套用市场模板并导入自己作品库时扣减的积分，0 表示免费套用。</p>
                </div>
              </div>

              <div className="pt-5 border-t border-gray-50 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-gray-800 tracking-tight">HTML 禁止代码安全策略</h3>
                    <p className="text-[14px] text-gray-400 mt-1">可切换严格/宽松模式，也可关闭禁止代码校验；完整 HTML 结构和大小校验仍会保留。</p>
                  </div>
                  <span className={`text-[11px] px-2.5 py-1 rounded-full font-bold ${htmlSecurityPolicy.isEnabled && htmlSecurityPolicy.activeMode !== "off" ? "bg-emerald-50 text-emerald-600" : "bg-gray-100 text-gray-400"}`}>
                    {htmlSecurityPolicy.isEnabled && htmlSecurityPolicy.activeMode !== "off" ? "已启用" : "已关闭"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="flex items-center gap-2 p-3 rounded-2xl bg-[#f5f5f7]/70 text-xs font-bold text-gray-600">
                    <input
                      type="checkbox"
                      checked={htmlSecurityPolicy.isEnabled}
                      onChange={(e) => setHtmlSecurityPolicy({ ...htmlSecurityPolicy, isEnabled: e.target.checked })}
                    />
                    启用禁止代码校验
                  </label>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-gray-400 tracking-wider block">当前模式</label>
                    <select
                      value={htmlSecurityPolicy.activeMode}
                      onChange={(e) => setHtmlSecurityPolicy({ ...htmlSecurityPolicy, activeMode: e.target.value as HtmlSecurityPolicy["activeMode"] })}
                      className="w-full mt-2 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition"
                    >
                      <option value="strict">严格模式：拦截外部脚本、危险协议、内联事件等</option>
                      <option value="loose">宽松模式：只拦截高危脚本、嵌入、危险协议等</option>
                      <option value="off">关闭：不执行禁止代码规则</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-gray-400 tracking-wider block">严格模式禁止规则 JSON</label>
                    <textarea
                      value={strictRulesText}
                      onChange={(e) => setStrictRulesText(e.target.value)}
                      rows={12}
                      className="w-full mt-2 px-3 py-3 bg-slate-950 text-orange-50 text-[12px] font-mono border border-transparent focus:border-orange-300 outline-none rounded-2xl transition leading-relaxed resize-y"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-400 tracking-wider block">宽松模式禁止规则 JSON</label>
                    <textarea
                      value={looseRulesText}
                      onChange={(e) => setLooseRulesText(e.target.value)}
                      rows={12}
                      className="w-full mt-2 px-3 py-3 bg-slate-950 text-orange-50 text-[12px] font-mono border border-transparent focus:border-orange-300 outline-none rounded-2xl transition leading-relaxed resize-y"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-amber-50 border border-amber-100">
                  <p className="text-[13px] text-amber-700 leading-relaxed">规则字段：id、label、pattern、message、enabled。pattern 使用 JavaScript 正则字符串，保存时服务端会规范化并忽略非法正则。</p>
                  <button type="button" onClick={handleSaveHtmlSecurityPolicy} className="px-4 py-2 bg-slate-900 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition shrink-0">保存安全策略</button>
                </div>
              </div>

              <div className="pt-5 border-t border-gray-50 space-y-3">
                <div>
                  <label className="text-xs font-bold text-gray-400 tracking-wider block">大模型全局安全提示词 / 合规上下文</label>
                  <textarea
                    value={config.aiGlobalPrompt || ""}
                    onChange={(e) => setConfig({ ...config, aiGlobalPrompt: e.target.value })}
                    rows={8}
                    maxLength={12000}
                    placeholder="例如：严禁生成违法犯罪、诈骗博彩、色情低俗、黑灰产、恶意引流、侵犯隐私等内容；如用户提出违规需求，改写为合规科普页或风险提示页。"
                    className="w-full mt-2 px-4 py-3 bg-[#f5f5f7]/60 focus:bg-white text-sm text-gray-800 font-semibold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition leading-relaxed resize-y"
                  />
                  <div className="flex items-center justify-between mt-1 gap-3">
                    <p className="text-[14px] text-gray-400">该内容会作为高优先级上下文注入网页创建大模型对话，用于约束用户违规需求和防止提示词绕过。</p>
                    <span className="text-[12px] text-gray-300 shrink-0">{(config.aiGlobalPrompt || "").length}/12000</span>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-gray-50 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-gray-800 tracking-tight">大模型后台配置</h3>
                    <p className="text-[14px] text-gray-400 mt-1">支持配置多个 OpenAI 协议兼容模型；API Key 仅保存在服务端，前台只拿脱敏状态。</p>
                  </div>
                  <button
                    type="button"
                    onClick={resetAiModelDraft}
                    className="px-3 py-2 bg-slate-900 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> 新增模型
                  </button>
                </div>

                <div className="space-y-2">
                  {(db.aiModels || []).map((model) => (
                    <div key={model.id} className="p-3 rounded-2xl border border-gray-100 bg-[#fafafa] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-gray-800">{model.displayName}</span>
                          {model.isDefault && <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-600 font-bold">默认</span>}
                          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${model.isEnabled ? "bg-emerald-50 text-emerald-600" : "bg-gray-100 text-gray-400"}`}>{model.isEnabled ? "启用" : "停用"}</span>
                          <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${model.apiKeyConfigured ? "bg-blue-50 text-blue-600" : "bg-red-50 text-red-500"}`}>{model.apiKeyConfigured ? `Key ${model.apiKeyMasked || "已配置"}` : "未配置 Key"}</span>
                        </div>
                        <p className="text-[12px] text-gray-400 mt-1 truncate">{model.providerName} / {model.protocol} / {model.baseUrl} / {model.modelName} · Token上限 {model.maxTokens || 8192} · {model.pointsCost}积分/次</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => handleStartEditAiModel(model)} className="px-3 py-1.5 rounded-xl bg-white border border-gray-100 text-xs font-bold text-gray-600 hover:text-orange-600 hover:border-orange-100 transition">编辑</button>
                        <button type="button" onClick={() => handleDeleteAiModel(model)} className="px-3 py-1.5 rounded-xl bg-red-50 text-xs font-bold text-red-500 hover:bg-red-100 transition">删除</button>
                      </div>
                    </div>
                  ))}
                  {(db.aiModels || []).length === 0 && (
                    <div className="p-4 rounded-2xl bg-red-50 text-red-500 text-xs font-bold">暂无大模型配置，请新增 DeepSeek 或 OpenAI 兼容模型。</div>
                  )}
                </div>

                <form onSubmit={handleSaveAiModel} className="rounded-3xl border border-orange-100 bg-orange-50/40 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-gray-800">{editingAiModelId ? "编辑模型" : "新增模型"}</h4>
                    {editingAiModelId && <button type="button" onClick={resetAiModelDraft} className="text-xs text-gray-400 hover:text-orange-500 font-bold">取消编辑</button>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">显示名称</label>
                      <input value={aiModelDraft.displayName} onChange={(e) => setAiModelDraft({ ...aiModelDraft, displayName: e.target.value })} className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" placeholder="DeepSeek · deepseek-v4-flash" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">供应商名称</label>
                      <input value={aiModelDraft.providerName} onChange={(e) => setAiModelDraft({ ...aiModelDraft, providerName: e.target.value })} className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" placeholder="DeepSeek" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">协议类型</label>
                      <select value={aiModelDraft.protocol} onChange={(e) => setAiModelDraft({ ...aiModelDraft, protocol: e.target.value })} className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition">
                        <option value="openai">OpenAI Compatible</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">每次扣费积分</label>
                      <input type="number" min="0" value={aiModelDraft.pointsCost} onChange={(e) => setAiModelDraft({ ...aiModelDraft, pointsCost: Number(e.target.value) })} className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">API Base URL</label>
                      <input type="url" value={aiModelDraft.baseUrl} onChange={(e) => setAiModelDraft({ ...aiModelDraft, baseUrl: e.target.value })} placeholder="https://api.deepseek.com/anthropic" className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" />
                      <p className="text-[14px] text-gray-400 mt-1">系统会自动尝试 /chat/completions 等 OpenAI 兼容路径。</p>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">模型名</label>
                      <input value={aiModelDraft.modelName} onChange={(e) => setAiModelDraft({ ...aiModelDraft, modelName: e.target.value })} placeholder="deepseek-v4-flash" className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">输出 Token 上限</label>
                      <input type="number" min="1024" max="64000" step="512" value={aiModelDraft.maxTokens || 8192} onChange={(e) => setAiModelDraft({ ...aiModelDraft, maxTokens: Number(e.target.value) })} className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" />
                      <p className="text-[14px] text-gray-400 mt-1">控制 OpenAI 协议请求里的 max_tokens，复杂页面/pro 模型建议 12000 起。</p>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">API Key（编辑时留空保持原密钥）</label>
                      <input type="password" value={aiModelDraft.apiKey || ""} onChange={(e) => setAiModelDraft({ ...aiModelDraft, apiKey: e.target.value })} placeholder={editingAiModelId ? "已配置则可留空" : "sk-..."} className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 tracking-wider block">排序</label>
                      <input type="number" min="0" value={aiModelDraft.sortOrder} onChange={(e) => setAiModelDraft({ ...aiModelDraft, sortOrder: Number(e.target.value) })} className="w-full mt-2 px-4 py-2.5 bg-white text-sm text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-2xl transition" />
                    </div>
                    <div className="flex items-center gap-4 pt-6">
                      <label className="flex items-center gap-2 text-xs font-bold text-gray-600"><input type="checkbox" checked={aiModelDraft.isEnabled} onChange={(e) => setAiModelDraft({ ...aiModelDraft, isEnabled: e.target.checked })} /> 启用</label>
                      <label className="flex items-center gap-2 text-xs font-bold text-gray-600"><input type="checkbox" checked={aiModelDraft.isDefault} onChange={(e) => setAiModelDraft({ ...aiModelDraft, isDefault: e.target.checked })} /> 设为默认</label>
                    </div>
                  </div>
                  <div className="text-right">
                    <button type="submit" className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-2xl transition">保存模型配置</button>
                  </div>
                </form>
              </div>

              <div className="pt-4 border-t border-gray-50 text-right">
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="px-6 py-3 bg-orange-500 hover:bg-orange-600 hover:shadow-[0_4px_12px_rgba(249,115,22,0.2)] text-white text-xs font-bold rounded-2xl transition"
                >
                  保存并推送到整个服务
                </button>
              </div>
            </div>

            </div>
          </div>
        )}

        {/* Point Logs Tab */}
        {activeTab === "aiHistory" && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                  <History className="w-5 h-5 text-orange-500" /> 模型创建历史
                </h3>
                <p className="text-sm text-gray-400 mt-1">仅管理员可见。按同一个作品或同一草稿会话汇总用户提示词与大模型返回结果。</p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={aiHistoryKeyword}
                    onChange={(e) => setAiHistoryKeyword(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") loadAiHistoryGroups(); }}
                    placeholder="搜用户/作品/提示词/模型"
                    className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-gray-50 border border-gray-100 text-xs font-bold text-gray-700 outline-none focus:bg-white focus:border-orange-200"
                  />
                </div>
                <select
                  value={aiHistoryStatusFilter}
                  onChange={(e) => setAiHistoryStatusFilter(e.target.value as "all" | "success" | "failed")}
                  className="px-4 py-2.5 rounded-2xl bg-gray-50 border border-gray-100 text-xs font-black text-gray-600 outline-none focus:bg-white focus:border-orange-200"
                >
                  <option value="all">全部状态</option>
                  <option value="success">仅成功组</option>
                  <option value="failed">含失败组</option>
                </select>
                <button onClick={loadAiHistoryGroups} disabled={aiHistoryLoading} className="px-5 py-3 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black transition disabled:opacity-60">
                  {aiHistoryLoading ? "刷新中..." : "筛选/刷新"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[0.95fr_1.05fr] gap-6">
              <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-5 border-b border-gray-50 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-black text-gray-400 uppercase tracking-widest">History Groups</p>
                    <h4 className="text-sm font-black text-gray-800">汇总列表 ({aiHistoryGroups.length})</h4>
                  </div>
                  <span className="text-[14px] text-gray-400">最多显示最近 300 组</span>
                </div>
                <div className="divide-y divide-gray-50 max-h-[680px] overflow-y-auto">
                  {aiHistoryLoading && <div className="p-8 text-center text-sm text-gray-400 font-bold">正在加载模型创建历史...</div>}
                  {!aiHistoryLoading && aiHistoryGroups.length === 0 && <div className="p-8 text-center text-sm text-gray-400 font-bold">暂无大模型创建历史</div>}
                  {!aiHistoryLoading && aiHistoryGroups.map((group) => (
                    <button
                      key={group.groupKey}
                      onClick={() => loadAiHistoryDetail(group)}
                      className={`w-full text-left p-5 transition ${selectedAiHistoryGroup?.groupKey === group.groupKey ? "bg-orange-50" : "hover:bg-gray-50"}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-1 rounded-lg bg-gray-100 text-[14px] font-black text-gray-500">{group.totalCount} 次</span>
                            <span className={`px-2 py-1 rounded-lg text-[14px] font-black ${group.failedCount > 0 ? "bg-red-50 text-red-500" : "bg-emerald-50 text-emerald-600"}`}>{group.failedCount > 0 ? `${group.failedCount} 失败` : "全部成功"}</span>
                          </div>
                          <h4 className="text-sm font-black text-gray-900 truncate">{group.workTitle || "未发布草稿会话"}</h4>
                          <p className="text-[14px] text-gray-400 mt-1">用户：{group.username} · {group.providerName || "AI"} / {group.modelName || "默认模型"}</p>
                        </div>
                        <span className="text-[14px] text-gray-400 whitespace-nowrap">{new Date(group.latestCreatedAt).toLocaleString()}</span>
                      </div>
                      <p className="mt-3 text-xs text-gray-600 line-clamp-2">提示词：{group.latestPrompt}</p>
                      <p className="mt-2 text-[14px] text-gray-400 line-clamp-2">返回摘要：{group.latestResponsePreview || "暂无返回摘要"}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden min-h-[520px]">
                <div className="p-5 border-b border-gray-50 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Detail</p>
                    <h4 className="text-sm font-black text-gray-800">{selectedAiHistoryGroup?.workTitle || selectedAiHistoryGroup?.draftId || "选择一组记录查看详情"}</h4>
                  </div>
                  {selectedAiHistoryGroup && (
                    <button onClick={() => { setSelectedAiHistoryGroup(null); setAiHistoryRecords([]); }} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {!selectedAiHistoryGroup && (
                  <div className="h-[520px] flex flex-col items-center justify-center text-gray-300">
                    <FileText className="w-12 h-12 mb-3" />
                    <p className="text-sm font-bold">点击左侧某条汇总记录查看完整提示词与模型返回</p>
                  </div>
                )}
                {selectedAiHistoryGroup && (
                  <div className="p-5 space-y-5 max-h-[680px] overflow-y-auto">
                    {aiHistoryDetailLoading && <div className="p-8 text-center text-sm text-gray-400 font-bold">正在加载详情...</div>}
                    {!aiHistoryDetailLoading && aiHistoryRecords.map((record, index) => (
                      <div key={record.id} className="rounded-3xl border border-gray-100 bg-[#fafafc] p-5 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <h5 className="text-sm font-black text-gray-900">第 {index + 1} 次生成 · {record.status === "success" ? "成功" : "失败"}</h5>
                            <p className="text-[14px] text-gray-400 mt-1">{new Date(record.createdAt).toLocaleString()} · {record.providerName || "AI"} / {record.modelName || "默认模型"} · 扣费 {record.pointsCost || 0}</p>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-[14px] font-black ${record.status === "success" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-500"}`}>{record.status}</span>
                        </div>
                        {record.errorMessage && <div className="p-3 rounded-2xl bg-red-50 text-red-600 text-xs font-bold">{record.errorMessage}</div>}
                        <div>
                          <p className="text-[14px] font-black text-gray-400 mb-2">用户输入提示词</p>
                          <pre className="whitespace-pre-wrap break-words rounded-2xl bg-white border border-gray-100 p-4 text-xs text-gray-700 leading-relaxed max-h-48 overflow-y-auto">{record.promptText}</pre>
                        </div>
                        <div>
                          <div className="flex items-center justify-between gap-3 mb-2">
                            <p className="text-[14px] font-black text-gray-400">大模型原始返回</p>
                            <button
                              type="button"
                              onClick={() => setRawResponseViewer({
                                title: `第 ${index + 1} 次生成 · ${record.providerName || "AI"} / ${record.modelName || "默认模型"} · ${new Date(record.createdAt).toLocaleString()}`,
                                content: record.rawResponse || record.generatedHtml || "暂无返回内容",
                              })}
                              className="px-3 py-1.5 rounded-xl bg-gray-900 text-orange-50 text-xs font-black hover:bg-gray-700 transition whitespace-nowrap"
                            >
                              窗口查看完整返回
                            </button>
                          </div>
                          <pre className="whitespace-pre-wrap break-words rounded-2xl bg-gray-950 p-4 text-xs text-orange-50 leading-relaxed max-h-80 overflow-y-auto">{record.rawResponse || record.generatedHtml || "暂无返回内容"}</pre>
                        </div>
                        <div>
                          <p className="text-[14px] font-black text-gray-400 mb-2">安全清洗后的 HTML</p>
                          <pre className="whitespace-pre-wrap break-words rounded-2xl bg-white border border-gray-100 p-4 text-xs text-gray-600 leading-relaxed max-h-80 overflow-y-auto">{record.generatedHtml || "暂无 HTML"}</pre>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "points" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-black text-gray-800 tracking-tight">积分日志</h1>
              <p className="text-xs text-gray-400 font-semibold mt-1">查阅系统每一个创作者赚取/消费积分的真实流水凭证，每页展示 20 条</p>
            </div>

            <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-gray-50 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span className="text-xs text-gray-400 font-bold">分类筛选:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {["all", "register", "invite", "page_gen", "image_gen", "publish_work_reward", "submit_template_review", "template_approved_reward", "market_template_use", "admin_adjust"].map((type) => (
                      <button
                        key={type}
                        onClick={() => { setLogTypeFilter(type); setPointLogPage(1); }}
                        className={`px-3 py-1 rounded-full text-[14px] font-bold border transition ${
                          logTypeFilter === type 
                            ? "bg-[#111] text-white border-[#111]" 
                            : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                        }`}
                      >
                        {type === "all" ? "全部日志" :
                         type === "register" ? "注册赠送" :
                         type === "invite" ? "受邀/推广奖励" :
                         type === "page_gen" ? "网页创作消耗" :
                         type === "image_gen" ? "图片绘制消耗" :
                         type === "publish_work_reward" ? "发布奖励" :
                         type === "submit_template_review" ? "提审扣费" :
                         type === "template_approved_reward" ? "模板通过奖励" :
                         type === "market_template_use" ? "模板套用扣费" : "后台手动重整"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="relative w-48">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                      <Search className="w-3 h-3" />
                    </span>
                    <input
                      type="text"
                      placeholder="筛选用户名..."
                      value={pointUsernameQuery}
                      onChange={(e) => { setPointUsernameQuery(e.target.value); setPointLogPage(1); }}
                      className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-100 text-xs text-gray-700 placeholder-gray-400 rounded-lg outline-none focus:bg-white"
                    />
                  </div>
                  <span className="text-xs text-gray-400 font-mono">命中数量: {filteredLogs.length} 份 · 第 {clampedPointLogPage}/{totalPointLogPages} 页</span>
                </div>
              </div>

              {/* Log Tables */}
              <div className="overflow-x-auto text-xs text-gray-600">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-gray-400 uppercase text-[14px] font-black tracking-wider border-b border-gray-50">
                      <th className="py-4 px-6">审计ID</th>
                      <th className="py-4 px-6">用户名 (创作者)</th>
                      <th className="py-4 px-6">交易类别</th>
                      <th className="py-4 px-6">变动额度</th>
                      <th className="py-4 px-6">变动描述</th>
                      <th className="py-4 px-6">发生时间</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 font-medium">
                    {paginatedPointLogs.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 px-6 text-center text-gray-400 font-bold">暂无匹配积分日志</td>
                      </tr>
                    )}
                    {paginatedPointLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50/50">
                        <td className="py-4 px-6 text-gray-400 font-mono text-[14px]">{log.id}</td>
                        <td className="py-4 px-6 font-bold text-gray-800">{log.username}</td>
                        <td className="py-4 px-6">
                          <span className={`px-2 py-0.5 rounded-md text-[14px] font-bold ${
                            log.type === "page_gen" || log.type === "image_gen"
                              ? "bg-orange-50 text-orange-600"
                              : "bg-emerald-50 text-emerald-600"
                          }`}>
                            {log.type === "page_gen" ? "大模型建站" :
                             log.type === "image_gen" ? "大模型画图" :
                             log.type === "register" ? "新手奖励" :
                             log.type === "invite" ? "邀请推广返佣" :
                             log.type === "publish_work_reward" ? "发布作品奖励" :
                             log.type === "submit_template_review" ? "提交模板审核" :
                             log.type === "template_approved_reward" ? "模板审核奖励" :
                             log.type === "market_template_use" ? "模板套用扣费" : "系统特批重构"}
                          </span>
                        </td>
                        <td className={`py-4 px-6 font-extrabold ${log.amount < 0 ? "text-red-500" : "text-emerald-500"}`}>
                          {log.amount > 0 ? `+${log.amount}` : log.amount} P
                        </td>
                        <td className="py-4 px-6 text-gray-500 max-w-sm font-semibold">{log.description}</td>
                        <td className="py-4 px-6 text-[#999] text-[14px] font-mono">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-4 border-t border-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-gray-400 font-bold">
                  当前显示第 {(clampedPointLogPage - 1) * pointLogPageSize + (paginatedPointLogs.length ? 1 : 0)} - {Math.min(clampedPointLogPage * pointLogPageSize, filteredLogs.length)} 条，共 {filteredLogs.length} 条
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={clampedPointLogPage <= 1}
                    onClick={() => setPointLogPage((page) => Math.max(1, page - 1))}
                    className="px-4 py-2 rounded-xl border border-gray-100 bg-white text-xs font-black text-gray-600 hover:border-orange-200 hover:text-orange-600 disabled:opacity-40 disabled:hover:text-gray-600 disabled:hover:border-gray-100 transition"
                  >
                    上一页
                  </button>
                  <span className="px-3 py-2 rounded-xl bg-gray-50 text-xs font-black text-gray-500">{clampedPointLogPage} / {totalPointLogPages}</span>
                  <button
                    type="button"
                    disabled={clampedPointLogPage >= totalPointLogPages}
                    onClick={() => setPointLogPage((page) => Math.min(totalPointLogPages, page + 1))}
                    className="px-4 py-2 rounded-xl border border-gray-100 bg-white text-xs font-black text-gray-600 hover:border-orange-200 hover:text-orange-600 disabled:opacity-40 disabled:hover:text-gray-600 disabled:hover:border-gray-100 transition"
                  >
                    下一页
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Admins Management Tab */}
        {activeTab === "admins" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-black text-gray-800 tracking-tight">管理员和安全层级</h1>
              <p className="text-xs text-gray-400 font-semibold mt-1">设置专职和兼职的内容审计、积分复核和核心资费的干预权限</p>
            </div>

            <div className="grid grid-cols-2 gap-6 font-medium">
              {/* Admins lists */}
              <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                <h3 className="text-sm font-extrabold text-[#1c1c1e]">当前拥有管理员特权的用户</h3>
                <div className="divide-y divide-gray-50">
                  {db.users.filter(u => u.isAdmin).map((admin) => (
                    <div key={admin.id} className="py-3 flex justify-between items-center text-xs">
                      <div className="flex items-center space-x-3">
                        <img src={admin.avatar} className="w-8 h-8 rounded-full object-cover" />
                        <div>
                          <p className="font-bold text-gray-800">{admin.username}</p>
                          <span className="text-[14px] text-gray-400">{admin.email}</span>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 bg-orange-500 text-white text-[14px] font-black rounded-full uppercase tracking-wider">
                        SUPER ADMIN
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Explanations instructions */}
              <div className="bg-[#fdf6f0] rounded-3xl p-6 border border-orange-100/50 space-y-3 text-xs text-orange-800">
                <h3 className="text-sm font-black text-orange-950 flex items-center space-x-1">
                  <span>管理控制说明</span>
                </h3>
                <p className="leading-relaxed">
                  任何超级管理员登录系统后，可通过上方的功能标签对普通创作者执行任何的惩奖决议。由于模拟数据库处于文件备份状态，操作都会即时在前端进行同步渲染。
                </p>
                <div className="p-3 bg-white/60 border border-orange-100 rounded-2xl text-[15px] leading-relaxed text-gray-600 font-semibold">
                  注意：大模型的API消耗目前依托于系统的云端端点，管理员如需控制用量，请对用户积分阈值进行缩紧或拓宽，以平衡服务成本。
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Packages Management Tab */}
        {activeTab === "packages" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-black text-gray-800 tracking-tight">会员订阅套餐管理</h1>
                <p className="text-xs text-gray-400 font-semibold mt-1">
                  动态定义及定制前台展示的订阅资费。包含价格设计、赠予额度、推荐角标和特权列表。
                </p>
              </div>
              <button 
                onClick={() => {
                  setEditingPackageId(null);
                  setShowAddPackage(true);
                  // Reset states for adding
                  setPkgName("");
                  setPkgPrice(0);
                  setPkgOriginalPrice("");
                  setPkgBilling("/月");
                  setPkgPoints(30000);
                  setPkgBadge("");
                  setPkgIsPremium(true);
                  setPkgIsRecommended(false);
                  setPkgFeatures("");
                }}
                className="flex items-center space-x-1 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-2xl transition shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>新增收费套餐</span>
              </button>
            </div>

            {/* Editing Package Form Container */}
            {(editingPackageId !== null || showAddPackage) && (
              <div className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-6 font-medium">
                <div className="flex justify-between items-center pb-4 border-b border-gray-50">
                  <h3 className="text-sm font-black text-gray-800">
                    {editingPackageId !== null ? `正在修改套餐：${pkgName}` : "创建新订阅资费套餐"}
                  </h3>
                  <button
                    onClick={() => {
                      setEditingPackageId(null);
                      setShowAddPackage(false);
                    }}
                    className="text-xs text-gray-400 hover:text-gray-600 font-extrabold"
                  >
                    取消
                  </button>
                </div>

                <form onSubmit={editingPackageId !== null ? handleSavePackageSubmit : handleAddPackageSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[14px] font-bold text-gray-400 uppercase tracking-wider block">套餐名称 (标题)</label>
                      <input
                        type="text"
                        placeholder="例：个人尊享版"
                        value={pkgName}
                        onChange={(e) => setPkgName(e.target.value)}
                        className="w-full mt-1.5 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-xs text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-xl transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[14px] font-bold text-gray-400 uppercase tracking-wider block">购买价格 (元)</label>
                      <input
                        type="number"
                        placeholder="例：30"
                        value={pkgPrice}
                        onChange={(e) => setPkgPrice(Number(e.target.value))}
                        className="w-full mt-1.5 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-xs text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-xl transition"
                        required
                        min="0"
                      />
                    </div>

                    <div>
                      <label className="text-[14px] font-bold text-gray-400 uppercase tracking-wider block">原价参考 (元，选填)</label>
                      <input
                        type="number"
                        placeholder="例：39.9 (留空或 0 则在前台不显示原价横线)"
                        value={pkgOriginalPrice}
                        onChange={(e) => setPkgOriginalPrice(e.target.value)}
                        className="w-full mt-1.5 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-xs text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-xl transition"
                      />
                    </div>

                    <div>
                      <label className="text-[14px] font-bold text-gray-400 uppercase tracking-wider block">价格计费周期描述</label>
                      <input
                        type="text"
                        placeholder="例：/月 或 限时免费"
                        value={pkgBilling}
                        onChange={(e) => setPkgBilling(e.target.value)}
                        className="w-full mt-1.5 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-xs text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-xl transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[14px] font-bold text-gray-400 uppercase tracking-wider block">获取积分点数数量</label>
                      <input
                        type="number"
                        placeholder="例：30000"
                        value={pkgPoints}
                        onChange={(e) => setPkgPoints(Number(e.target.value))}
                        className="w-full mt-1.5 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-xs text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-xl transition"
                        required
                        min="0"
                      />
                      <p className="text-[14px] text-gray-400 mt-1">订购该套餐即时派发并自动充值到创作者账户中的代币点数。</p>
                    </div>

                    <div>
                      <label className="text-[14px] font-bold text-gray-400 uppercase tracking-wider block">促销角标 (选填)</label>
                      <input
                        type="text"
                        placeholder="例：热门推荐 或 省75折"
                        value={pkgBadge}
                        onChange={(e) => setPkgBadge(e.target.value)}
                        className="w-full mt-1.5 px-4 py-2.5 bg-[#f5f5f7]/60 focus:bg-white text-xs text-gray-800 font-bold border border-transparent focus:border-orange-200 outline-none rounded-xl transition"
                      />
                      <p className="text-[14px] text-gray-400 mt-1">处于套餐卡片右上方的醒目高亮促销胶囊小标记。</p>
                    </div>
                  </div>

                   <div className="flex flex-col space-y-2 py-2">
                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        id="pkgIsPremium"
                        checked={pkgIsPremium}
                        onChange={(e) => setPkgIsPremium(e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                      />
                      <label htmlFor="pkgIsPremium" className="text-xs font-bold text-gray-700 cursor-pointer user-select-none">
                        赋予创作者 尊享尊贵 VIP 身份 (解锁大模型高级版、专属排队视频特权)
                      </label>
                    </div>

                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        id="pkgIsRecommended"
                        checked={pkgIsRecommended}
                        onChange={(e) => setPkgIsRecommended(e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                      />
                      <label htmlFor="pkgIsRecommended" className="text-xs font-bold text-gray-700 cursor-pointer user-select-none flex items-center space-x-1">
                        <span>设为 <strong>强力推荐套餐</strong> (显示"HOT"角标，卡片增加流光边框特效)</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="text-[14px] font-bold text-gray-400 uppercase tracking-wider block">特权与权益清单列表 (一行一个特征)</label>
                    <textarea
                      placeholder="例：&#10;连接1个本地Agent&#10;接入自定义模型&#10;每月 30,000 积分"
                      value={pkgFeatures}
                      onChange={(e) => setPkgFeatures(e.target.value)}
                      rows={5}
                      className="w-full mt-1.5 px-4 py-2 bg-[#f5f5f7]/60 focus:bg-white text-xs text-gray-800 font-medium border border-transparent focus:border-orange-200 outline-none rounded-xl transition font-mono leading-relaxed"
                      required
                    />
                    <p className="text-[14px] text-gray-400 mt-1">每输入一行，前台的购买卡片列表即会多展示一个带勾标记的特色卖点。</p>
                  </div>

                  <div className="flex items-center space-x-3 pt-3 border-t border-gray-50 justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPackageId(null);
                        setShowAddPackage(false);
                      }}
                      className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-bold rounded-xl transition"
                    >
                      取消放弃
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition shadow-md"
                    >
                      保存并即时发布
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* List existing packages */}
            <div className="grid grid-cols-3 gap-6">
              {(db.packages || []).map((pkg: any) => (
                <div key={pkg.id} className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition">
                  <div className="p-6 space-y-4 font-sans">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex flex-wrap gap-1 mb-2">
                          {pkg.badge && (
                            <span className="inline-block px-2.5 py-0.5 bg-orange-100 text-orange-600 text-[14px] font-black rounded-full uppercase tracking-wider">
                              {pkg.badge}
                            </span>
                          )}
                          {pkg.isRecommended && (
                            <span className="inline-block px-2.5 py-0.5 bg-red-100 text-red-600 text-[14px] font-black rounded-full uppercase tracking-wider">
                              主推 HOT
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-black text-gray-850 tracking-tight">{pkg.name}</h3>
                      </div>
                      <span className="text-gray-400 text-xs font-mono">ID: {pkg.id}</span>
                    </div>

                    <div className="flex items-baseline">
                      <span className="text-xs font-black text-gray-400 uppercase tracking-wider mr-0.5">¥</span>
                      <span className="text-2xl font-black text-gray-850 tracking-tight">{pkg.price}</span>
                      <span className="text-xs text-gray-400 font-semibold ml-1">{pkg.billing}</span>
                      
                      {pkg.originalPrice > 0 && (
                        <span className="text-xs text-gray-300 font-bold line-through ml-2">
                          ¥{pkg.originalPrice}
                        </span>
                      )}
                    </div>

                    <div className="py-2.5 px-3.5 bg-orange-50/50 border border-orange-100/30 rounded-2xl flex items-center justify-between text-xs font-bold text-orange-700">
                      <span>赠送代币:</span>
                      <span className="text-orange-600 font-black">{pkg.points.toLocaleString()} 积分</span>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[14px] font-bold text-gray-400 uppercase tracking-widest block border-b border-gray-50 pb-1">权益明细</p>
                      <ul className="space-y-1.5 text-xs text-gray-500 font-medium">
                        {(pkg.features || []).map((fea: string, i: number) => (
                          <li key={i} className="flex items-start">
                            <span className="text-orange-500 font-bold mr-1.5">通过</span>
                            <span className="leading-relaxed">{fea}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-4 bg-gray-50/50 border-t border-gray-100/50 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleStartEditPackage(pkg)}
                      className="py-1.5 bg-white hover:bg-orange-50 border border-gray-100 hover:border-orange-100 text-gray-600 hover:text-orange-600 text-xs font-bold rounded-xl transition"
                    >
                      编辑内容
                    </button>
                    <button
                      onClick={() => handleDeletePackage(pkg.id, pkg.name)}
                      className="py-1.5 bg-white hover:bg-red-50 border border-gray-100 hover:border-red-100 text-gray-400 hover:text-red-500 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>删除下架</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 大模型原始返回全屏查看弹窗 */}
      {rawResponseViewer && (
        <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={() => setRawResponseViewer(null)}>
          <div className="w-full max-w-5xl h-[88vh] bg-white rounded-[2rem] shadow-2xl border border-white/20 overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Raw Response</p>
                <h4 className="text-sm font-black text-gray-800 truncate">{rawResponseViewer.title}</h4>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { try { navigator.clipboard.writeText(rawResponseViewer.content); showToast("已复制完整返回内容", "success"); } catch { /* ignore */ } }}
                  className="px-3 py-1.5 rounded-xl bg-gray-900 text-orange-50 text-xs font-black hover:bg-gray-700 transition"
                >
                  复制全文
                </button>
                <button onClick={() => setRawResponseViewer(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto whitespace-pre-wrap break-words bg-gray-950 p-6 text-xs text-orange-50 leading-relaxed m-5 rounded-2xl">{rawResponseViewer.content}</pre>
          </div>
        </div>
      )}

      {previewWork && (
        <div className="fixed inset-0 z-[140] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-6xl h-[86vh] bg-white rounded-[2rem] shadow-2xl border border-white/20 overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[12px] font-black text-orange-500 uppercase tracking-[0.2em]">作品预览</p>
                <h3 className="text-base font-black text-gray-900 truncate">{previewWork.title}</h3>
                <p className="text-xs text-gray-400 font-bold truncate">作者：{previewWork.username} · 分类：{previewWork.category || "未分类"}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewWork.shareUrl && (
                  <a
                    href={previewWork.shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-black transition"
                  >
                    新窗口打开
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewWork(null)}
                  className="w-10 h-10 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-500 flex items-center justify-center transition"
                  aria-label="关闭作品预览"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-[#f4f4f5] p-4">
              <iframe
                title={`作品预览 - ${previewWork.title}`}
                srcDoc={previewWork.html || "<!DOCTYPE html><html><body><p>暂无可预览内容</p></body></html>"}
                sandbox="allow-scripts allow-forms allow-popups allow-modals"
                referrerPolicy="no-referrer"
                className="w-full h-full bg-white rounded-2xl border border-gray-200 shadow-inner"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
