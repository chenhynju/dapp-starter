'use client';
import { useCallback, useState } from 'react';
import { useAccount, useChainId, useConnect, useSignMessage } from 'wagmi';
import { createSiweMessage } from 'viem/siwe';
import { api } from '@/lib/api';

/**
 * EIP-4361（SIWE）钱包登录 / 绑定：
 * 连接钱包 → POST /auth/wallet/nonce 取挑战 → 生成 SIWE 消息并签名
 * → verify 换取平台 JWT（登录）或 bind 绑定到当前账号。
 */
export function useSiweLogin() {
  const { address, isConnected } = useAccount();
  const { connectAsync, connectors } = useConnect();
  const { signMessageAsync } = useSignMessage();
  const chainId = useChainId();
  const [loading, setLoading] = useState(false);

  /** 完成「连接 → 取 nonce → 签名」三步，返回消息与签名 */
  const signChallenge = useCallback(async (): Promise<{
    address: `0x${string}`;
    message: string;
    signature: `0x${string}`;
  }> => {
    setLoading(true);
    try {
      let account = address;
      if (!isConnected || !account) {
        // 默认使用注入式钱包（MetaMask / Coinbase Wallet / 浏览器内嵌）
        const injected = connectors.find((c) => c.id === 'injected') ?? connectors[0];
        const result = await connectAsync({ connector: injected! });
        account = result.accounts[0];
      }

      const { data: challenge } = await api.post('/auth/wallet/nonce', { address: account });

      const origin =
        process.env.NEXT_PUBLIC_WEB_URL ??
        (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

      const message = createSiweMessage({
        domain: new URL(origin).host,
        uri: origin,
        address: account,
        statement: '登录 DApp Starter：仅此一次签名验证，不产生任何链上交易。',
        chainId: chainId || 1,
        nonce: challenge.nonce,
        version: '1',
      });

      const signature = await signMessageAsync({ message });
      return { address: account, message, signature };
    } finally {
      setLoading(false);
    }
  }, [address, isConnected, connectors, connectAsync, signMessageAsync, chainId]);

  /** 未登录场景：签名后换取 JWT */
  const login = useCallback(async (): Promise<{ accessToken: string }> => {
    const { message, signature } = await signChallenge();
    const { data } = await api.post('/auth/wallet/verify', { message, signature });
    return { accessToken: data.accessToken as string };
  }, [signChallenge]);

  /** 已登录场景：签名后绑定到当前账号 */
  const bind = useCallback(async () => {
    const { message, signature } = await signChallenge();
    const { data } = await api.post('/auth/wallet/bind', { message, signature });
    return data as { id: string; address: string; bound: boolean };
  }, [signChallenge]);

  return { login, bind, signChallenge, loading };
}
