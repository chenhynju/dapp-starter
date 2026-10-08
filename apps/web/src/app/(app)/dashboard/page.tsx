'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import { Card, Badge, Empty } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';

const TX_TONE: Record<string, 'slate' | 'amber' | 'green' | 'red'> = {
  SUBMITTED: 'amber',
  CONFIRMED: 'green',
  FAILED: 'red',
} as const;

const TX_LABEL: Record<string, string> = {
  SUBMITTED: '已提交',
  CONFIRMED: '已确认',
  FAILED: '失败',
};

function shortHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [org, setOrg] = useState<any>(null);
  const [txs, setTxs] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      api.get('/organizations/current'),
      api.get('/transactions', { params: { pageSize: 6 } }).catch(() => ({ data: { items: [] } })),
    ]).then(([o, t]) => {
      setOrg(o.data);
      setTxs(t.data.items ?? []);
    });
  }, []);

  const stats = [
    { label: '登记合约', value: org?._count?.contracts ?? 0 },
    { label: '链上交易', value: org?._count?.transactions ?? 0 },
    { label: '组织成员', value: org?._count?.memberships ?? 0 },
    { label: '绑定钱包', value: user?.wallets?.length ?? 0 },
  ];

  return (
    <div className="p-6">
      <PageHeader
        title={`你好，${user?.name ?? ''}`}
        description={`${org?.name ?? ''} · 链上资产工作台`}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-2xl font-semibold text-slate-800">{s.value}</div>
            <div className="text-xs text-slate-500 mt-1">{s.label}</div>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-700">最近交易</h2>
            <Link href="/transactions" className="text-xs text-indigo-600 hover:underline">
              查看全部
            </Link>
          </div>
          {txs.length === 0 ? (
            <Empty text="暂无交易记录" />
          ) : (
            <div className="divide-y divide-slate-100">
              {txs.map((tx) => (
                <Link
                  key={tx.id}
                  href="/transactions"
                  className="flex items-center justify-between py-2.5 hover:bg-slate-50 -mx-2 px-2 rounded"
                >
                  <div className="min-w-0">
                    <div className="text-sm text-slate-700 font-mono truncate">
                      {tx.functionName ?? shortHash(tx.hash)}
                    </div>
                    <div className="text-xs text-slate-400">
                      {tx.chain?.name} · {shortHash(tx.hash)}
                    </div>
                  </div>
                  <Badge tone={TX_TONE[tx.status] ?? 'slate'}>{TX_LABEL[tx.status] ?? tx.status}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">快速开始</h2>
          <ul className="space-y-3 text-sm text-slate-600">
            <li>
              <Link href="/contracts" className="text-indigo-600 hover:underline">
                登记合约
              </Link>
              <p className="text-xs text-slate-400 mt-0.5">录入链、地址与 ABI，跟踪组织关注的合约</p>
            </li>
            <li>
              <Link href="/transactions" className="text-indigo-600 hover:underline">
                跟踪交易
              </Link>
              <p className="text-xs text-slate-400 mt-0.5">登记链上交易并回填执行结果</p>
            </li>
            <li>
              <Link href="/wallets" className="text-indigo-600 hover:underline">
                绑定钱包
              </Link>
              <p className="text-xs text-slate-400 mt-0.5">使用 EIP-4361 SIWE 免密签名登录</p>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
