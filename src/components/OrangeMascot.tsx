import React from "react";
import { motion, AnimatePresence } from "motion/react";

interface OrangeMascotProps {
  focusedField: "username" | "email" | "password" | "captcha" | "referrer" | null;
  usernameLength: number;
  emailLength: number;
  isRegistering: boolean;
  hasError: boolean;
  isLoading: boolean;
}

export default function OrangeMascot({
  focusedField,
  usernameLength,
  emailLength,
  isRegistering,
  hasError,
  isLoading,
}: OrangeMascotProps) {
  // Eye tracking offset calculation based on keyboard length
  const textLength = focusedField === "username" ? usernameLength : focusedField === "email" ? emailLength : 0;
  
  // Calculate horizontal pupil offset (ranges from -8px to +8px)
  let pupilX = 0;
  let pupilY = 0;

  if (focusedField === "username" || focusedField === "email") {
    // Look left initially, and track to the right as text length increases (caps around 25 chars)
    pupilX = -8 + Math.min(16, textLength * 0.85);
    pupilY = 1.5; // Look slightly down towards the input fields
  } else if (focusedField === "captcha" || focusedField === "referrer") {
    // Look straight down at the bottom fields
    pupilX = 0;
    pupilY = 7;
  } else if (focusedField === "password") {
    // Shying away / looking up/inward
    pupilX = 0;
    pupilY = -3;
  }

  const isCoveringEyes = focusedField === "password";

  // Winking or bouncing on hover
  const [isHovered, setIsHovered] = React.useState(false);

  return (
    <div 
      className="relative w-20 h-20 sm:w-28 sm:h-28 mx-auto flex items-center justify-center select-none cursor-pointer scale-95 hover:scale-100 duration-300"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Dynamic ambient background glow */}
      <div className="absolute inset-2 bg-gradient-to-tr from-orange-400/10 via-amber-300/15 to-transparent rounded-full blur-2xl -z-10" />

      <svg
        width="100%"
        height="100%"
        viewBox="0 0 200 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_10px_20px_rgba(235,100,0,0.12)]"
      >
        <defs>
          {/* Main Orange Body Gradient */}
          <radialGradient id="orangeGrad" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#FFF3D1" />
            <stop offset="30%" stopColor="#FFA62B" />
            <stop offset="85%" stopColor="#F96302" />
            <stop offset="100%" stopColor="#C44100" />
          </radialGradient>
          
          {/* Green Leaf Gradient */}
          <linearGradient id="leafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ADF525" />
            <stop offset="50%" stopColor="#5FC30B" />
            <stop offset="100%" stopColor="#287302" />
          </linearGradient>

          {/* Under-body Shadow */}
          <radialGradient id="orangeShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(196,65,0,0.3)" />
            <stop offset="100%" stopColor="rgba(196,65,0,0)" />
          </radialGradient>

          {/* Blush Cheek Blur */}
          <filter id="cheekBlur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
        </defs>

        {/* Ambient shadow underneath orange body */}
        <ellipse cx="100" cy="178" rx="55" ry="9" fill="url(#orangeShadow)" />

        {/* Branch / Twig */}
        <motion.path
          d="M100,50 Q104,32 98,18"
          stroke="#4F2D18"
          strokeWidth="5"
          strokeLinecap="round"
          animate={{
            rotate: isLoading ? [0, 8, -8, 0] : isHovered ? [0, -10, 10, 0] : [0, 1, -1, 0],
          }}
          transition={{
            repeat: Infinity,
            duration: isLoading ? 1 : 2.5,
            ease: "easeInOut",
          }}
        />

        {/* Top Leaf */}
        <motion.path
          d="M98,18 C115,10 134,22 124,32 C114,40 102,30 98,18 Z"
          fill="url(#leafGrad)"
          stroke="#205B01"
          strokeWidth="2.5"
          style={{ transformOrigin: "98px 18px" }}
          animate={{
            rotate: isLoading ? [0, 360] : isCoveringEyes ? [0, 8, -8, 0] : isHovered ? [0, 15, -15, 0] : [0, -2, 2, 0],
            scale: isHovered ? 1.15 : 1,
          }}
          transition={{
            repeat: isLoading ? Infinity : undefined,
            duration: isLoading ? 1.5 : 2,
            ease: "easeInOut",
          }}
        />

        {/* Orange Body Sphere */}
        <motion.circle
          cx="100"
          cy="114"
          r="64"
          fill="url(#orangeGrad)"
          stroke="#9F3602"
          strokeWidth="3.5"
          animate={
            isLoading
              ? { scale: [1, 1.05, 1], y: [0, -4, 0] }
              : hasError
              ? { x: [-4, 4, -4, 4, 0], scale: 0.97 }
              : isHovered
              ? { scale: 1.04, y: -2 }
              : { scale: 1, y: 0 }
          }
          transition={{
            duration: hasError ? 0.4 : 0.6,
            ease: "easeInOut",
            repeat: isLoading ? Infinity : 0,
          }}
        />

        {/* High-fidelity Cheek Blushes */}
        <g opacity="0.65">
          <circle cx="56" cy="123" r="10" fill="#FF4D79" filter="url(#cheekBlur)" />
          <circle cx="144" cy="123" r="10" fill="#FF4D79" filter="url(#cheekBlur)" />
        </g>

        {/* Decorative Speckles (Real Orange Skin Textures) */}
        <g fill="#B84400" opacity="0.3">
          <circle cx="60" cy="85" r="1.5" />
          <circle cx="50" cy="100" r="1.5" />
          <circle cx="140" cy="85" r="1.5" />
          <circle cx="152" cy="100" r="1.5" />
          <circle cx="100" cy="164" r="2" />
        </g>

        {/* Eyes Workspace */}
        <g id="interactive-eyes">
          {!isCoveringEyes ? (
            <>
              {/* Left Eye Whites */}
              <circle cx="70" cy="104" r="12" fill="#FFFFFF" stroke="#662200" strokeWidth="3" />
              {/* Left Pupil with smart dynamic tracking */}
              <motion.circle
                cx={70 + pupilX}
                cy={104 + pupilY}
                r="6.5"
                fill="#1E0D03"
                animate={hasError ? { scaleY: 0.2 } : { scaleY: 1 }}
                transition={{ type: "spring", stiffness: 150, damping: 15 }}
              />
              {/* Glowing Eye Sparkle reflection */}
              <circle cx={72.5 + pupilX} cy={101 + pupilY} r="2.5" fill="#FFFFFF" />
              <circle cx={67.5 + pupilX} cy={106 + pupilY} r="1" fill="#FFFFFF" />

              {/* Right Eye Whites (Winks if hovered) */}
              <AnimatePresence mode="popLayout">
                {isHovered && !isLoading && !hasError ? (
                  // Elegant wink curve
                  <motion.path
                    d="M118,104 Q130,94 142,104"
                    stroke="#662200"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                  />
                ) : (
                  // Standard right eye with tracking
                  <g key="right-eye-normal">
                    <circle cx="130" cy="104" r="12" fill="#FFFFFF" stroke="#662200" strokeWidth="3" />
                    <motion.circle
                      cx={130 + pupilX}
                      cy={104 + pupilY}
                      r="6.5"
                      fill="#1E0D03"
                      animate={hasError ? { scaleY: 0.2 } : { scaleY: 1 }}
                      transition={{ type: "spring", stiffness: 150, damping: 15 }}
                    />
                    <circle cx={132.5 + pupilX} cy={101 + pupilY} r="2.5" fill="#FFFFFF" />
                    <circle cx={127.5 + pupilX} cy={106 + pupilY} r="1" fill="#FFFFFF" />
                  </g>
                )}
              </AnimatePresence>

              {/* Responsive Eyebrows for different moods */}
              <motion.path
                d={hasError ? "M60,93 L74,94" : "M58,91 Q70,85 76,93"}
                stroke="#662200"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              <motion.path
                d={hasError ? "M126,94 L140,93" : "M124,93 Q130,85 142,91"}
                stroke="#662200"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : (
            // Shying / Blindfolded look: cute, closed expressions
            <>
              <path
                d="M62,107 Q70,101 78,107"
                stroke="#662200"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M122,107 Q130,101 138,107"
                stroke="#662200"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
              />
              {/* Worried / shy inner eyebrows tilt */}
              <path d="M60,95 Q70,92 76,98" stroke="#662200" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              <path d="M124,98 Q130,92 140,95" stroke="#662200" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            </>
          )}
        </g>

        {/* Dynamic Interactive Mouth */}
        <motion.path
          d={
            hasError
              ? "M90,132 Q100,124 110,132" // Sad curve
              : isCoveringEyes
              ? "M95,130 A5,5 0 1,1 105,130 A5,5 0 1,1 95,130" // Shy little circular whistle mouth
              : "M88,127 Q100,142 112,127" // Heartwarming cute smile
          }
          stroke="#662200"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill={isCoveringEyes ? "#FF6F91" : "none"}
          animate={isCoveringEyes ? { scale: [1, 1.1, 1] } : {}}
          transition={{ repeat: Infinity, duration: 1.8 }}
        />

        {/* Left Arm (Green Leaf Glove with high dynamic range rotation) */}
        <motion.g
          style={{ transformOrigin: "38px 145px" }}
          animate={
            isCoveringEyes
              ? {
                  x: 24,
                  y: -36,
                  rotate: -135,
                  scale: 1.25,
                }
              : isLoading
              ? {
                  y: [0, -8, 0],
                  rotate: [0, -12, 12, 0],
                }
              : isHovered
              ? {
                  rotate: [0, -15, 10, 0],
                }
              : {
                  x: 0,
                  y: 0,
                  rotate: 0,
                }
          }
          transition={
            isLoading
              ? {
                  y: { ease: "easeInOut", duration: 1, repeat: Infinity },
                  rotate: { ease: "easeInOut", duration: 1.2, repeat: Infinity }
                }
              : isHovered
              ? {
                  rotate: { ease: "easeInOut", duration: 0.6 }
                }
              : {
                  type: "spring",
                  stiffness: 155,
                  damping: 15,
                }
          }
        >
          {/* Stem link to arm */}
          <path d="M42,142 C30,138 22,125 36,134 Z" fill="#205B01" opacity="0.3" />
          <path
            d="M24,146 C12,140 24,116 44,132 C54,140 40,154 24,146 Z"
            fill="url(#leafGrad)"
            stroke="#1D5301"
            strokeWidth="2.5"
          />
        </motion.g>

        {/* Right Arm (Green Leaf Glove) */}
        <motion.g
          style={{ transformOrigin: "162px 145px" }}
          animate={
            isCoveringEyes
              ? {
                  x: -24,
                  y: -36,
                  rotate: 135,
                  scale: 1.25,
                }
              : isLoading
              ? {
                  y: [0, -8, 0],
                  rotate: [0, 12, -12, 0],
                }
              : isHovered
              ? {
                  rotate: [0, 15, -10, 0],
                }
              : {
                  x: 0,
                  y: 0,
                  rotate: 0,
                }
          }
          transition={
            isLoading
              ? {
                  y: { ease: "easeInOut", duration: 1, repeat: Infinity },
                  rotate: { ease: "easeInOut", duration: 1.2, repeat: Infinity }
                }
              : isHovered
              ? {
                  rotate: { ease: "easeInOut", duration: 0.6 }
                }
              : {
                  type: "spring",
                  stiffness: 155,
                  damping: 15,
                }
          }
        >
          <path d="M158,142 C170,138 178,125 164,134 Z" fill="#205B01" opacity="0.3" />
          <path
            d="M176,146 C188,140 176,116 156,132 C146,140 160,154 176,146 Z"
            fill="url(#leafGrad)"
            stroke="#1D5301"
            strokeWidth="2.5"
          />
        </motion.g>
      </svg>

      {/* Interactive Floating feedback words on hover, success, or errors */}
      <AnimatePresence>
        {isHovered && !isCoveringEyes && !hasError && !isLoading && (
          <motion.div
            className="absolute top-1 right-2 bg-orange-500 text-white text-[14px] font-black py-1 px-2.5 rounded-full shadow-lg pointer-events-none"
            initial={{ opacity: 0, scale: 0.6, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
          >
            Hi! 🍊
          </motion.div>
        )}
        {isCoveringEyes && (
          <motion.div
            className="absolute top-1 bg-gray-900 text-white text-[14px] font-bold py-1 px-2.5 rounded-full pointer-events-none tracking-wide"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            🙈 密码保密中...
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
