export interface User {
  id: string;
  username: string;
  email: string;
  avatar: string;
  points: number;
  createdAt: string;
  referrerId?: string;
  isAdmin?: boolean;
  isPremium?: boolean;
  packageId?: string;
  customCategories?: { id: string; name: string }[];
}

export interface Package {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  billing: string;
  points: number;
  badge?: string;
  isPremium: boolean;
  features: string[];
  isRecommended?: boolean;
}

export interface Work {
  id: string;
  userId: string;
  username: string;
  title: string;
  description: string;
  html: string;
  background: string; // Image URL or Base64 or background CSS style
  shareSlug?: string;
  shareUrl?: string;
  views: number;
  clicks: number;
  isMarket: boolean;
  marketStatus?: 'private' | 'pending' | 'approved';
  reviewReason?: string;
  contentReviewStatus?: 'pending' | 'approved' | 'rejected' | 'appealing';
  contentReviewReason?: string;
  contentReviewFlags?: string[];
  externalLinkCount?: number;
  hasExternalLinks?: boolean;
  appealText?: string;
  appealedAt?: string;
  category: string; // Keep for legacy, but we will add categoryId
  categoryId?: string; // New: Folder/Category ID
  recommended: boolean;
  rankOrder: number;
  createdAt: string;
}

export interface PointLog {
  id: string;
  userId: string;
  username: string;
  type: 'register' | 'invite' | 'page_gen' | 'image_gen' | 'admin_adjust' | 'upgrade_premium' | string;
  amount: number;
  description: string;
  createdAt: string;
}

export interface Referral {
  id: string;
  inviterId: string;
  inviteeId: string;
  inviteeName: string;
  inviteeEmail: string;
  pointsEarned: number;
  createdAt: string;
}

export interface AiModelConfig {
  id: string;
  providerName: string;
  displayName: string;
  protocol: string;
  baseUrl: string;
  modelName: string;
  maxTokens: number;
  pointsCost: number;
  isEnabled: boolean;
  isDefault: boolean;
  sortOrder: number;
  apiKey?: string;
  apiKeyConfigured?: boolean;
  apiKeyMasked?: string;
}

export interface HtmlSecurityRule {
  id: string;
  label: string;
  pattern: string;
  message: string;
  enabled: boolean;
}

export interface HtmlSecurityPolicy {
  isEnabled: boolean;
  activeMode: 'strict' | 'loose' | 'off';
  strictRules: HtmlSecurityRule[];
  looseRules: HtmlSecurityRule[];
}

export interface SystemConfig {
  initialPoints: number;
  pageGenPointsCost: number;
  imageGenPointsCost: number;
  inviteRewardPoints: number;
  publishWorkRewardPoints?: number;
  submitTemplateReviewCost?: number;
  templateApprovedRewardPoints?: number;
  marketTemplateUseCost?: number;
  categories?: string[];
  contentReviewEnabled?: boolean;
  aiProtocol?: string;
  aiBaseUrl?: string;
  aiModel?: string;
  aiProviderName?: string;
  aiApiKey?: string;
  aiApiKeyConfigured?: boolean;
  aiApiKeyMasked?: string;
  aiGlobalPrompt?: string;
}

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: 'super' | 'editor';
  createdAt: string;
}

export interface DashboardStats {
  totalUsers: number;
  totalWorks: number;
  totalMarketWorks: number;
  totalPointsCirculating: number;
}

export interface WorkReviewLog {
  id: string;
  workId: string;
  workTitle: string;
  userId: string;
  username: string;
  action: 'submitted' | 'approved' | 'rejected';
  reason?: string;
  adminUserId?: string;
  adminUsername?: string;
  createdAt: string;
}

export interface ForbiddenWord {
  id: number;
  word: string;
  category: string;
  isEnabled: boolean;
  sortOrder: number;
  createdAt: string;
}
