import React from "react";
import { X, Check } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Package } from "../types";

interface PurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  packages: Package[];
  currentUser: any;
  onPurchase: (packageId: string) => Promise<boolean | void> | boolean | void;
}

export default function PurchaseModal({
  isOpen,
  onClose,
  packages = [],
  currentUser,
  onPurchase
}: PurchaseModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-550 flex items-center justify-center p-4">
        {/* Transparent dark blurred backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-[#0f0f12]/80 backdrop-blur-md cursor-pointer"
        />

        {/* Modal Outer Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.93, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.93, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 350 }}
          className="relative w-full max-w-7xl bg-white rounded-[32px] shadow-[0_32px_120px_rgba(0,0,0,0.15)] border border-gray-100 overflow-hidden z-10 flex flex-col max-h-[98vh]"
        >
          {/* Header Close button */}
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2 rounded-full bg-gray-50 hover:bg-orange-50 text-gray-400 hover:text-orange-500 transition-all active:scale-90"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Modal Header details */}
          <div className="p-8 pb-3 text-center space-y-1 bg-gradient-to-b from-orange-50/30 to-transparent">
            {currentUser?.isPremium && (
              <span className="inline-block px-3 py-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[14px] font-black rounded-full uppercase tracking-wider shadow-sm">
                👑 您当前已是尊贵的一闪尊享会员
              </span>
            )}
            <h2 className="text-2xl md:text-3xl font-black text-gray-800 tracking-tight">
              选择适合您的尊享创作套餐
            </h2>
            <p className="text-xs md:text-sm text-gray-400 font-semibold max-w-xl mx-auto">
              激发无限多媒体创作灵感，一键解锁多款高级算力与专属本地 Agent 工作台，让灵光即时涌现。
            </p>
          </div>

          {/* Core Package cards list container */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-12 py-2">
            <div className={`grid grid-cols-1 md:grid-cols-${Math.min(3, Math.max(1, packages.length))} gap-0 md:gap-0 max-w-7xl mx-auto pt-8 pb-14`}>
              {packages.map((pkg) => {
                const isPremiumPkg = pkg.isPremium;
                // Highlight standard featured plans
                const isFeatured = isPremiumPkg || pkg.badge === "热门推介" || pkg.badge === "旗舰精选";

                // Detect current customer user subscription details
                const currentPkgId = currentUser?.packageId || (currentUser?.isPremium ? "pro" : "free");
                const isCurrentPkg = pkg.id === currentPkgId;

                // Inner card content
                const cardContent = (
                  <div
                    className={`relative rounded-[28px] p-6 flex flex-col justify-between transition-all duration-300 font-sans flex-1 h-full z-10 ${
                      pkg.isRecommended
                        ? "bg-transparent"
                        : isFeatured
                          ? "border border-orange-500 bg-gradient-to-b from-orange-50/15 to-transparent bg-white animate-in"
                          : "border border-gray-100 hover:border-gray-200 bg-white"
                    }`}
                  >
                    {/* Active Plan Indicator Badge (Left Top Corner) */}
                    {isCurrentPkg && (
                      <div className="absolute -top-3.5 left-6 bg-emerald-500 text-white text-[14px] font-black px-3.5 py-1 rounded-full shadow-[0_4px_12px_rgba(16,185,129,0.3)] flex items-center space-x-1.5 z-30 animate-pulse">
                        <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
                        <span>当前正在享用</span>
                      </div>
                    )}

                    {/* Highly Recommended HOT badge (Right Top Corner) */}
                    {pkg.isRecommended ? (
                      <span className="absolute -top-3.5 right-6 transform text-[14px] font-black rounded-full bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 text-white px-3.5 py-1 uppercase tracking-wider shadow-[0_6px_16px_rgba(239,68,68,0.35)] flex items-center space-x-1 animate-bounce z-30">
                        <span>🔥</span>
                        <span>HOT 爆款推荐</span>
                      </span>
                    ) : pkg.badge ? (
                      <span className={`absolute top-0 right-6 transform -translate-y-1/2 px-3 py-0.5 text-[14px] font-black rounded-full uppercase tracking-wider shadow-sm z-30 ${
                        isFeatured
                          ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white"
                          : "bg-gray-100 text-gray-500"
                      }`}>
                        {pkg.badge}
                      </span>
                    ) : null}

                    <div className="space-y-4">
                      {/* Package Name Title */}
                      <div className="pt-1">
                        <h4 className="text-base font-black text-gray-800 flex items-center space-x-1.5">
                          <span>{pkg.name}</span>
                        </h4>
                        {pkg.points > 0 ? (
                          <div className="inline-block mt-1 px-2 py-0.5 bg-orange-50 border border-orange-100/30 text-[14px] text-orange-600 font-bold rounded-lg leading-none">
                            赠送 {pkg.points.toLocaleString()} 积分
                          </div>
                        ) : (
                          <div className="inline-block mt-1 px-2 py-0.5 bg-gray-50 text-[14px] text-gray-400 font-bold rounded-lg leading-none">
                            基础日常体验
                          </div>
                        )}
                      </div>

                      {/* Package Pricing Display */}
                      <div className="flex items-baseline py-1">
                        <span className="text-gray-400 text-xs font-bold mr-0.5">¥</span>
                        <span className="text-3xl font-black text-gray-850 tracking-tight font-sans">
                          {pkg.price}
                        </span>
                        <span className="text-gray-400 text-xs ml-1 font-semibold">
                          {pkg.billing}
                        </span>
                        {pkg.originalPrice && pkg.originalPrice > pkg.price ? (
                          <span className="text-xs text-gray-300 font-bold line-through ml-2.5">
                            ¥{pkg.originalPrice}
                          </span>
                        ) : null}
                      </div>

                      <div className="border-t border-gray-100/60 my-2" />

                      {/* Features bullets checkmarks list */}
                      <ul className="space-y-2 text-xs text-gray-500 font-medium font-sans">
                        {pkg.features.map((feature, idx) => (
                           <li key={idx} className="flex items-start">
                             <span className="text-orange-500 font-semibold mr-2 mt-0.5 flex-shrink-0">
                               <Check className="w-3.5 h-3.5" />
                             </span>
                             <span className="leading-relaxed text-gray-600 font-bold text-[15px]">{feature}</span>
                           </li>
                        ))}
                      </ul>
                    </div>

                    {/* Subscription CTA Action Button */}
                    <div className="pt-6 mt-6 border-t border-gray-50/50">
                      {isCurrentPkg ? (
                        <button
                          disabled={true}
                          className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-gray-50 text-emerald-600 border border-emerald-100/30 cursor-not-allowed flex items-center justify-center space-x-1.5 z-10"
                        >
                          <span className="text-emerald-500 font-extrabold text-[14px]">✓</span>
                          <span>当前正在享用此套餐</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            onPurchase(pkg.id);
                          }}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-black transition-all cursor-pointer shadow-sm active:scale-98 ${
                            pkg.isRecommended
                              ? "bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 text-white shadow-orange-500/15 hover:shadow-lg"
                              : isFeatured
                                ? "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-orange-500/10 hover:shadow-md"
                                : pkg.price === 0
                                  ? "bg-gray-50 hover:bg-gray-100 text-gray-500 border border-gray-100"
                                  : "bg-white hover:bg-orange-50 text-orange-600 border border-orange-100"
                          }`}
                        >
                          {pkg.price === 0 ? "免费激活" : `立即升级 • ¥${pkg.price}`}
                        </button>
                      )}
                    </div>
                  </div>
                );

                const cardElement = pkg.isRecommended ? (
                  <div
                    className="relative rounded-[28px] overflow-visible flex flex-col hover:scale-[1.04] hover:-translate-y-1.5 transition-all duration-300 shadow-[0_12px_36px_rgba(249,115,22,0.15)] hover:shadow-[0_24px_50px_rgba(249,115,22,0.28)] flex-1 p-[3px] min-w-[240px] md:min-w-0"
                  >
                    {/* Ambient floating streaming meteor border layout (overflow-hidden ONLY on this absolute layer so badges can spill over freely!) */}
                    <div className="absolute inset-0 rounded-[28px] overflow-hidden pointer-events-none z-0">
                      {/* Conic rotating sweep filtered to look like a single fiery meteor trailing custom glowing light ray */}
                      <div 
                        className="absolute inset-[-150%] animate-[spin_3.5s_linear_infinite] bg-[conic-gradient(from_0deg_at_50%_50%,#ef4444_0%,#f97316_4%,#f59e0b_8%,transparent_12%,transparent_100%)]" 
                        style={{ filter: "drop-shadow(0 0 8px rgba(249,115,22,0.85))" }}
                      />
                      <div className="absolute inset-[3px] rounded-[26px] bg-white z-0" />
                    </div>
                    {cardContent}
                  </div>
                ) : (
                  <div
                    className={`flex flex-col flex-1 rounded-[28px] transition-all duration-300 transform min-w-[240px] md:min-w-0 ${
                      isFeatured 
                        ? "scale-[1.01] hover:scale-[1.04] hover:-translate-y-1.5 shadow-[0_12px_40px_rgba(249,115,22,0.12)] hover:shadow-[0_22px_45px_rgba(249,115,22,0.22)] bg-white" 
                        : "hover:scale-[1.02] hover:-translate-y-1 shadow-sm hover:shadow-xl bg-white"
                    }`}
                  >
                    {cardContent}
                  </div>
                );

                return (
                  <div
                    key={pkg.id}
                    className="p-3 sm:p-5 flex flex-col hover:z-20 transition-all duration-300"
                  >
                    {cardElement}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer disclaimer and credit */}
          <div className="p-6 bg-gray-50 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between text-gray-400 font-medium text-[14px] space-y-2 sm:space-y-0">
            <div className="flex items-center space-x-1">
              <span>🛡️ 安全加密收银通道 • 自动即时发放到账 •</span>
              <span className="text-orange-500 font-bold">一闪灵光专属退订保障</span>
            </div>
            <div className="text-gray-350">
              如有疑问？请联系站点管理员获取帮助
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
