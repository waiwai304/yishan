import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import 'dotenv/config';

// 站点对外访问地址：用于替换 index.html 中的 __SITE_URL__ 占位（SEO canonical / og:url / JSON-LD）。
// 取自 .env 的 SITE_URL；未配置时使用占位域名，部署前请修改。
const SITE_URL = (process.env.SITE_URL || 'https://yishan.example.com').replace(/\/+$/, '');

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'yishan:site-url',
        // 开发与构建时都会把 index.html 里的 __SITE_URL__ 替换为实际站点地址
        transformIndexHtml(html) {
          return html.replace(/__SITE_URL__/g, SITE_URL);
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // 设置 DISABLE_HMR=true 可关闭热更新与文件监听（低配机器/容器内运行时节省 CPU）
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // 安全：开发服务器禁止对外提供密钥、服务端源码、脚本与 SQL
      // （server.ts 中另有一层访问保护中间件，开发 / 生产模式均生效；此处仅作兜底，
      //   清单保持保守，避免误伤 node_modules 内需要被加载的文件，例如 vite/dist/client）
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/server.ts',
          '**/server.cjs*',
          '**/scripts/**',
          '**/sql/**',
          '**/db.json',
        ],
      },
    },
  };
});
