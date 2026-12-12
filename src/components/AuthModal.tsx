import React, { useState, useEffect } from "react";
import { User as UserIcon, KeyRound, Mail, UserPlus, LogIn, Sparkles } from "lucide-react";
import { User } from "../types";
import OrangeMascot from "./OrangeMascot";
import BrandGlyph from "./BrandGlyph";

interface AuthModalProps {
  onLoginSuccess: (user: User, token?: string) => void;
  isFullPage?: boolean;
  defaultMode?: "login" | "register";
  initialReferrerCode?: string;
}

export default function AuthModal({ onLoginSuccess, isFullPage = true, defaultMode = "login", initialReferrerCode = "" }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(defaultMode === "login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referrerCode, setReferrerCode] = useState(initialReferrerCode);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<"username" | "email" | "password" | "captcha" | "referrer" | null>(null);

  // Graphics Captcha state
  const [captchaCode, setCaptchaCode] = useState(() => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  });
  const [userCaptcha, setUserCaptcha] = useState("");

  // Register lockout state
  const [registerCaptchaErrors, setRegisterCaptchaErrors] = useState(0);
  const [registerLockTime, setRegisterLockTime] = useState<number>(0);

  // Locked Account Dialog state
  const [showLockPopup, setShowLockPopup] = useState(false);
  const [lockedEmail, setLockedEmail] = useState("");
  const [lockedEmailCodeProposed, setLockedEmailCodeProposed] = useState("");
  const [enteredEmailCode, setEnteredEmailCode] = useState("");

  useEffect(() => {
    setIsLogin(defaultMode === "login");
  }, [defaultMode]);

  useEffect(() => {
    if (initialReferrerCode) {
      setReferrerCode(initialReferrerCode);
    }
  }, [initialReferrerCode]);

  // Countdown timer for registration locking
  useEffect(() => {
    if (registerLockTime <= 0) return;
    const interval = setInterval(() => {
      setRegisterLockTime((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setRegisterCaptchaErrors(0); // Clear counter on unlock
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [registerLockTime]);

  const refreshCaptcha = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptchaCode(code);
    setUserCaptcha("");
  };

  // Switch tabs & clear inputs + fresh CAPTCHA
  const handleTabSwitch = (toLogin: boolean) => {
    setIsLogin(toLogin);
    setError("");
    refreshCaptcha();
  };

  const handleSubmit = async (e?: React.FormEvent, emailCodeToSubmit?: string) => {
    if (e) e.preventDefault();
    setError("");

    // 1. Validate graphical CAPTCHA first (only if we're not inside the direct email code unlock request)
    if (!emailCodeToSubmit) {
      if (userCaptcha.trim().toLowerCase() !== captchaCode.toLowerCase()) {
        if (!isLogin) {
          const nextErrors = registerCaptchaErrors + 1;
          setRegisterCaptchaErrors(nextErrors);
          
          if (nextErrors >= 5) {
            setRegisterLockTime(60); // 1 minute countdown lockout
            setError("注册图形验证码连续输错达5次！请您休息一下，注册通道已锁定1分钟。");
            refreshCaptcha();
            return;
          } else {
            setError(`图形验证码输入不正确！已连续输错 ${nextErrors} 次（超过5次将锁定一分钟限制点击）。`);
            refreshCaptcha();
            return;
          }
        } else {
          setError("图形验证码错误，请重新输入！");
          refreshCaptcha();
          return;
        }
      }
    }

    setLoading(true);

    const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
    const bodyObj = isLogin
      ? { usernameOrEmail: username, password, emailCode: emailCodeToSubmit }
      : { username, email, password, referrerCode };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyObj),
      });

      const data = await res.json();

      // Check for lock status codes returned by backend
      if (res.status === 423 || (data && data.isLocked)) {
        setLockedEmail(data.email || "");
        setLockedEmailCodeProposed(data.emailCode || "");
        setShowLockPopup(true);
        setError(data.error || "您的账号已被安全锁定，请通过邮箱验证码进行身份验证解锁！");
        setLoading(false);
        refreshCaptcha();
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || "发生了未知错误，请重试。");
      }

      // Success
      setShowLockPopup(false);
      onLoginSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message || "连接服务器失败，软件可能处于准备状态。");
      refreshCaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={isFullPage ? "min-h-screen bg-[#fafafc] flex flex-col justify-center items-center px-3 py-6 relative" : "bg-white flex flex-col justify-center items-center p-1 relative w-full"}>
      {/* Platform Branding Logo */}
      <div className={`text-center space-y-1 ${isFullPage ? "mb-4" : "mb-2 mt-1"}`}>
        <div className="flex items-center justify-center">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 shadow-md flex items-center justify-center text-white scale-100 hover:scale-105 transition-transform duration-200">
            <BrandGlyph className="w-5 h-5 fill-current" />
          </div>
        </div>
        <OrangeMascot
          focusedField={focusedField}
          usernameLength={username.length}
          emailLength={email.length}
          isRegistering={!isLogin}
          hasError={!!error}
          isLoading={loading}
        />
        <h1 className={`font-extrabold text-[#1c1c1e] tracking-tight ${isFullPage ? "text-xl" : "text-base"}`}>产品智能发布平台</h1>
        {isFullPage && (
          <p className="text-[15px] text-gray-500 font-medium">自适应 HTML 建站 ・ 积金大模型驱动 ・ iOS 极致美学体系</p>
        )}
      </div>

      <div className={`w-full transition-all duration-300 bg-white overflow-hidden ${
        isLogin ? "max-w-md" : "max-w-2xl"
      } ${isFullPage ? "rounded-[32px] border border-gray-100 shadow-[0_12px_44px_rgba(0,0,0,0.03)]" : "border-0"}`}>
        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-50">
          <button
            onClick={() => handleTabSwitch(true)}
            className={`flex-1 py-4 text-center text-sm font-bold transition-all ${
              isLogin ? "text-orange-500 border-b-2 border-orange-500" : "text-gray-400 hover:text-gray-600"
            }`}
          >
            欢迎登录
          </button>
          <button
            onClick={() => handleTabSwitch(false)}
            className={`flex-1 py-4 text-center text-sm font-bold transition-all ${
              !isLogin ? "text-orange-500 border-b-2 border-orange-500" : "text-gray-400 hover:text-gray-600"
            }`}
          >
            免费注册
          </button>
        </div>

        <div className="p-3 sm:p-6">
          <form onSubmit={(e) => handleSubmit(e)} className="space-y-3">
            {error && (
              <div className="p-3 bg-orange-50 text-orange-600 text-xs font-semibold rounded-2xl border border-orange-100">
                {error}
              </div>
            )}

            {isLogin ? (
              // Login Form Fields: single column, cozy density
              <div className="space-y-3">
                <div className="relative border border-gray-200 focus-within:border-orange-500 rounded-2xl bg-gray-50 focus-within:bg-white px-3.5 py-1.5 transition-all flex items-center space-x-2.5 shadow-sm focus-within:shadow-[0_4px_12px_rgba(249,115,22,0.06)]">
                  <span className="text-gray-400 pointer-events-none shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </span>
                  <div className="flex-1 text-left min-w-0">
                    <span className="block text-[14px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5 select-none">
                      用户名或邮箱
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="注册用户名或关联邮箱"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      onFocus={() => setFocusedField("username")}
                      onBlur={() => setFocusedField(null)}
                      className="w-full text-xs text-gray-800 bg-transparent outline-none h-6 py-0 font-bold placeholder-gray-300"
                    />
                  </div>
                </div>

                <div className="relative border border-gray-200 focus-within:border-orange-500 rounded-2xl bg-gray-50 focus-within:bg-white px-3.5 py-1.5 transition-all flex items-center space-x-2.5 shadow-sm focus-within:shadow-[0_4px_12px_rgba(249,115,22,0.06)]">
                  <span className="text-gray-400 pointer-events-none shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <div className="flex-1 text-left min-w-0">
                    <span className="block text-[14px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5 select-none">
                      登录密码
                    </span>
                    <input
                      type="password"
                      required
                      placeholder="请输入您的密码"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField(null)}
                      className="w-full text-xs text-gray-800 bg-transparent outline-none h-6 py-0 font-bold placeholder-gray-300"
                    />
                  </div>
                </div>
              </div>
            ) : (
              // Register Form Fields: 2-column wide layout, reduces vertical length drastically
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                <div className="relative border border-gray-200 focus-within:border-orange-500 rounded-2xl bg-gray-50 focus-within:bg-white px-3.5 py-1.5 transition-all flex items-center space-x-2.5 shadow-sm focus-within:shadow-[0_4px_12px_rgba(249,115,22,0.06)]">
                  <span className="text-gray-400 pointer-events-none shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </span>
                  <div className="flex-1 text-left min-w-0">
                    <span className="block text-[14px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5 select-none">
                      用户名
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="新字母或数字用户名"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      onFocus={() => setFocusedField("username")}
                      onBlur={() => setFocusedField(null)}
                      className="w-full text-xs text-gray-800 bg-transparent outline-none h-6 py-0 font-bold placeholder-gray-300"
                    />
                  </div>
                </div>

                <div className="relative border border-gray-200 focus-within:border-orange-500 rounded-2xl bg-gray-50 focus-within:bg-white px-3.5 py-1.5 transition-all flex items-center space-x-2.5 shadow-sm focus-within:shadow-[0_4px_12px_rgba(249,115,22,0.06)]">
                  <span className="text-gray-400 pointer-events-none shrink-0">
                    <Mail className="w-4 h-4" />
                  </span>
                  <div className="flex-1 text-left min-w-0">
                    <span className="block text-[14px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5 select-none">
                      电子邮箱
                    </span>
                    <input
                      type="email"
                      required
                      placeholder="联系电子邮箱"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onFocus={() => setFocusedField("email")}
                      onBlur={() => setFocusedField(null)}
                      className="w-full text-xs text-gray-800 bg-transparent outline-none h-6 py-0 font-bold placeholder-gray-300"
                    />
                  </div>
                </div>

                <div className="relative border border-gray-200 focus-within:border-orange-500 rounded-2xl bg-gray-50 focus-within:bg-white px-3.5 py-1.5 transition-all flex items-center space-x-2.5 shadow-sm focus-within:shadow-[0_4px_12px_rgba(249,115,22,0.06)]">
                  <span className="text-gray-400 pointer-events-none shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <div className="flex-1 text-left min-w-0">
                    <span className="block text-[14px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5 select-none">
                      登录密码
                    </span>
                    <input
                      type="password"
                      required
                      placeholder="设置高强度密码"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField(null)}
                      className="w-full text-xs text-gray-800 bg-transparent outline-none h-6 py-0 font-bold placeholder-gray-300"
                    />
                  </div>
                </div>

                <div className="relative border border-gray-200 focus-within:border-orange-500 rounded-2xl bg-gray-50 focus-within:bg-white px-3.5 py-1.5 transition-all flex items-center space-x-2.5 shadow-sm focus-within:shadow-[0_4px_12px_rgba(249,115,22,0.06)]">
                  <span className="text-gray-400 pointer-events-none shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  <div className="flex-1 text-left min-w-0">
                    <span className="block text-[14px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5 select-none">
                      推荐码 (可选享+30)
                    </span>
                    <input
                      type="text"
                      placeholder="邀请人用户名/ID"
                      value={referrerCode}
                      onChange={(e) => setReferrerCode(e.target.value)}
                      onFocus={() => setFocusedField("referrer")}
                      onBlur={() => setFocusedField(null)}
                      className="w-full text-xs text-gray-800 bg-transparent outline-none h-6 py-0 font-bold placeholder-gray-300"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Graphics CAPTCHA wrapper built directly into UI */}
            <div className="pt-1">
              <div className="flex space-x-3 items-center">
                <div className="flex-1 relative border border-gray-200 focus-within:border-orange-500 rounded-2xl bg-gray-50 focus-within:bg-white px-3.5 py-1.5 transition-all shadow-sm focus-within:shadow-[0_4px_12px_rgba(249,115,22,0.06)]">
                  <div className="text-left min-w-0">
                    <span className="block text-[14px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5 select-none">
                      图形验证码
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="区分大小写"
                      value={userCaptcha}
                      onChange={(e) => setUserCaptcha(e.target.value)}
                      onFocus={() => setFocusedField("captcha")}
                      onBlur={() => setFocusedField(null)}
                      className="w-full text-xs text-gray-800 bg-transparent outline-none h-6 py-0 font-bold placeholder-gray-300 font-mono tracking-wider animate-none"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={refreshCaptcha}
                  className="w-24 h-11 bg-orange-50 border border-orange-100 hover:border-orange-200 rounded-2xl flex items-center justify-center cursor-pointer select-none relative overflow-hidden shrink-0 transition-colors"
                  title="点击刷新验证码"
                >
                  <div className="absolute inset-x-0 top-1/3 h-[1px] bg-red-400/20 transform rotate-3"></div>
                  <div className="absolute inset-x-0 top-2/3 h-[1px] bg-blue-400/25 transform -rotate-6"></div>
                  <div className="absolute inset-x-0 top-1/2 h-[1px] bg-orange-400/30"></div>
                  <span className="relative z-10 font-mono font-black text-sm tracking-widest text-orange-600 select-none pointer-events-none italic">
                    {captchaCode}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || (!isLogin && registerLockTime > 0)}
              className="w-full py-2.5 sm:py-3 bg-orange-500 hover:bg-orange-600 hover:shadow-[0_4px_16px_rgba(249,115,22,0.25)] text-white font-bold text-xs sm:text-sm rounded-2xl transition duration-200 flex items-center justify-center space-x-2 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed select-none cursor-pointer"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : !isLogin && registerLockTime > 0 ? (
                <span>请休息一下 ({registerLockTime}秒后重试)</span>
              ) : isLogin ? (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>开始进入平台</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>完成注册并领积分</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Elegant Password Incorrect Account Locked Verification Popup */}
      {showLockPopup && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-[24px] sm:rounded-[32px] max-w-md w-full p-5 sm:p-8 border border-red-50 shadow-[0_20px_50px_rgba(239,68,68,0.1)] space-y-4 sm:space-y-6 my-auto max-h-[92vh] overflow-y-auto">
            <div className="text-center space-y-1 sm:space-y-2">
              <div className="inline-flex p-2.5 sm:p-3 bg-red-50 text-red-500 rounded-2xl">
                <KeyRound className="w-6 h-6 sm:w-8 sm:h-8 animate-bounce" />
              </div>
              <h2 className="text-base sm:text-xl font-extrabold text-gray-900 tracking-tight">账号已被锁定</h2>
              <p className="text-[15px] sm:text-xs text-gray-500">
                该账号因密码连续输入错误达5次，现已被安全策略临时锁定。请完成绑定的安全邮箱验证码校准解锁。
              </p>
            </div>

            {/* Sandbox Email Mock Box */}
            <div className="bg-gradient-to-r from-red-50/50 to-orange-50/50 p-3 sm:p-4 border border-red-100 rounded-2xl space-y-1.5">
              <div className="flex items-center space-x-1.5 text-red-650 font-extrabold text-[14px] sm:text-[15px] uppercase tracking-wide">
                <Mail className="w-3.5 h-3.5 shadow-sm" />
                <span>【邮箱安全服务通道】虚拟收件箱</span>
              </div>
              <p className="text-[14px] sm:text-[15px] text-gray-650 leading-relaxed">
                平台已自动向该账户绑定的个人保密邮箱 <strong className="text-gray-800 font-extrabold font-mono">{lockedEmail}</strong> 发送了解锁核验代码：
              </p>
              <div className="bg-white py-2 border border-red-150 rounded-xl font-mono text-center text-xs sm:text-sm font-black text-red-600 tracking-[0.2em] shadow-sm">
                {lockedEmailCodeProposed}
              </div>
              <p className="text-[14px] text-gray-400 text-center">
                （提示：沙盒环境已为您拦截并展示该邮件，请直接输入上方验证码）
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-[14px] sm:text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">
                请输入 6 位解封验证码
              </label>
              <input
                type="text"
                maxLength={6}
                placeholder="此处键入验证码"
                value={enteredEmailCode}
                onChange={(e) => setEnteredEmailCode(e.target.value)}
                className="w-full text-center tracking-widest font-mono text-sm sm:text-base font-black px-4 py-2.5 sm:py-3.5 bg-gray-50 rounded-2xl border border-gray-150 outline-none focus:border-red-400 focus:bg-white transition-all shadow-inner"
              />
            </div>

            <div className="flex space-x-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowLockPopup(false);
                  setError("");
                }}
                className="flex-1 py-2.5 sm:py-3 bg-gray-100 hover:bg-gray-150 text-gray-500 font-extrabold text-xs rounded-2xl transition"
              >
                返回
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(undefined, enteredEmailCode)}
                className="flex-1 py-2.5 sm:py-3 bg-red-500 hover:bg-red-600 hover:shadow-lg hover:shadow-red-500/25 text-white font-extrabold text-xs rounded-2xl transition"
              >
                验证并进行登录
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
