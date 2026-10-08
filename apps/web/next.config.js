/** @type {import('next').NextConfig} */

// webpack 由 next 内置提供
const webpack = require('webpack');

const nextConfig = {
  reactStrictMode: true,
  // Docker 部署用：产物自带 node_modules 裁剪，next start 免装依赖。
  // 本地 Windows 默认关闭（standalone 需要创建符号链接权限），Dockerfile 中 BUILD_STANDALONE=1 开启。
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  webpack: (config) => {
    // @wagmi/connectors 的 barrel 会拉入 @coinbase/cdp-sdk，
    // 其 x402 支付模块（@x402/evm、@x402/svm/*）是可选依赖且本底座不使用，
    // 打包时直接忽略，避免 webpack Module not found。
    // pino-pretty 同理：WalletConnect logger 仅在 pretty 传输时需要，浏览器包用不到。
    // @metamask/sdk 的 React Native 存储也是可选依赖，Web 构建忽略。
    config.plugins.push(
      new webpack.IgnorePlugin({
        resourceRegExp: /^(@x402\/|pino-pretty$|@react-native-async-storage\/)/,
      }),
    );
    return config;
  },
};
module.exports = nextConfig;
