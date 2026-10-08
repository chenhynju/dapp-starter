import { http, createConfig } from 'wagmi';
import { injected, walletConnect } from 'wagmi/connectors';
import {
  mainnet,
  sepolia,
  base,
  baseSepolia,
  optimism,
  arbitrum,
  polygon,
  bsc,
} from 'wagmi/chains';

/**
 * 与后端 chain_chain 字典保持一致的链集合。
 * rpcUrl 留空时 viem 走链内置公共 RPC；生产请替换为 Alchemy/Infura/QuickNode。
 */
export const SUPPORTED_CHAINS = [
  mainnet,
  base,
  optimism,
  arbitrum,
  polygon,
  bsc,
  sepolia,
  baseSepolia,
] as const;

const wcProjectId = process.env.NEXT_PUBLIC_WC_PROJECT_ID;

export const wagmiConfig = createConfig({
  chains: SUPPORTED_CHAINS,
  // 无 WalletConnect projectId 时仅启用注入式连接器（MetaMask / 浏览器钱包）
  connectors: [
    injected({ shimDisconnect: true }),
    ...(wcProjectId
      ? [
          walletConnect({
            projectId: wcProjectId,
            showQrModal: true,
            metadata: {
              name: 'DApp Starter',
              description: 'Multi-tenant DApp starter',
              url:
                typeof window !== 'undefined'
                  ? window.location.origin
                  : process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000',
              icons: [],
            },
          }),
        ]
      : []),
  ],
  transports: SUPPORTED_CHAINS.reduce(
    (acc, chain) => {
      acc[chain.id] = http();
      return acc;
    },
    {} as Record<number, ReturnType<typeof http>>,
  ),
  ssr: true,
});

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig;
  }
}
