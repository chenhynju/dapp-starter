'use client';
import { useState } from 'react';
import { useAccount, useDisconnect } from 'wagmi';
import PageHeader from '@/components/PageHeader';
import { Card, Button, Badge, Empty, InlineError } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { useSiweLogin } from '@/lib/use-siwe-login';

export default function WalletsPage() {
  const user = useAuthStore((s) => s.user);
  const loadProfile = useAuthStore((s) => s.loadProfile);
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { bind, loading } = useSiweLogin();
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const wallets = user?.wallets ?? [];
  const connectedBound =
    isConnected && address && wallets.some((w) => w.address === address.toLowerCase());

  const onBind = async () => {
    setError(null);
    try {
      await bind();
      await loadProfile();
    } catch (e: any) {
      if (e?.code === 4001 || e?.name === 'UserRejectedRequestError') return;
      setError(e.response?.data?.message ?? e?.shortMessage ?? '绑定失败');
    }
  };

  const onUnbind = async (id: string) => {
    if (!confirm('确认解绑该钱包？解绑后将无法用它免密登录本账号。')) return;
    setBusyId(id);
    setError(null);
    try {
      await api.delete(`/auth/wallet/${id}`);
      await loadProfile();
    } catch (e: any) {
      setError(e.response?.data?.message ?? '解绑失败');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-6">
      <PageHeader title="我的钱包" description="管理绑定到当前账号的 EVM 钱包，支持 EIP-4361 签名免密登录">
        <Button onClick={onBind} disabled={loading || connectedBound}>
          {loading ? '等待钱包签名…' : connectedBound ? '当前钱包已绑定' : '连接并绑定钱包'}
        </Button>
      </PageHeader>

      {isConnected ? (
        <Card className="p-4 mb-4 flex items-center justify-between bg-slate-50">
          <div>
            <div className="text-xs text-slate-500">浏览器钱包当前连接</div>
            <div className="font-mono text-sm text-slate-800 mt-0.5">{address}</div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => disconnect()}>
            断开连接
          </Button>
        </Card>
      ) : null}

      <InlineError message={error} />

      {wallets.length === 0 ? (
        <Empty text="尚未绑定钱包，点击右上角「连接并绑定钱包」开始" />
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-medium">地址</th>
                <th className="px-4 py-3 font-medium">备注</th>
                <th className="px-4 py-3 font-medium">最近连接</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {wallets.map((w) => (
                <tr key={w.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <span className="font-mono text-slate-700">{w.address}</span>
                    {isConnected && address?.toLowerCase() === w.address ? (
                      <Badge tone="green" className="ml-2">当前连接</Badge>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{w.label ?? '-'}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">
                    {w.lastConnectedAt
                      ? new Date(w.lastConnectedAt).toLocaleString('zh-CN', { hour12: false })
                      : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId === w.id}
                      onClick={() => onUnbind(w.id)}
                    >
                      {busyId === w.id ? '解绑中…' : '解绑'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
