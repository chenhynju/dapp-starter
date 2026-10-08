'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatEther } from 'ethers';
import PageHeader from '@/components/PageHeader';
import {
  Card, Button, Badge, Modal, Input, Select, Field, Textarea, Empty, InlineError,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';

const TX_TONE: Record<string, 'amber' | 'green' | 'red'> = {
  SUBMITTED: 'amber',
  CONFIRMED: 'green',
  FAILED: 'red',
};
const TX_LABEL: Record<string, string> = {
  SUBMITTED: '已提交',
  CONFIRMED: '已确认',
  FAILED: '失败',
};

function short(h: string) {
  return `${h.slice(0, 10)}…${h.slice(-8)}`;
}
function shortAddr(a?: string | null) {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '-';
}
function formatTime(s?: string | null) {
  return s ? new Date(s).toLocaleString('zh-CN', { hour12: false }) : '-';
}

export default function TransactionsPage() {
  const hasPerm = useAuthStore((s) => s.hasPerm);
  const canManage = hasPerm('transaction:manage');

  const [chains, setChains] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [chainFilter, setChainFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [contractFilter, setContractFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 登记表单
  const [fChainId, setFChainId] = useState('');
  const [fContractId, setFContractId] = useState('');
  const [fHash, setFHash] = useState('');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');
  const [fFn, setFFn] = useState('');
  const [fValue, setFValue] = useState('');
  const [fArgs, setFArgs] = useState('');

  // 回填表单
  const [sStatus, setSStatus] = useState<'CONFIRMED' | 'FAILED'>('CONFIRMED');
  const [sGas, setSGas] = useState('');
  const [sGasPrice, setSGasPrice] = useState('');
  const [sBlock, setSBlock] = useState('');
  const [sReason, setSReason] = useState('');

  const refresh = useCallback(async () => {
    const { data } = await api.get('/transactions', {
      params: {
        page,
        pageSize,
        ...(chainFilter ? { chainId: chainFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(contractFilter ? { contractId: contractFilter } : {}),
      },
    });
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
  }, [page, chainFilter, statusFilter, contractFilter]);

  useEffect(() => {
    api.get('/chains').then((r) => {
      setChains(r.data);
      if (r.data[0]) setFChainId(String(r.data[0].chainId));
    }).catch(() => {});
    api.get('/contracts').then((r) => setContracts(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const chainName = (id: number) => chains.find((c) => c.chainId === id)?.name ?? `#${id}`;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // 登记弹窗中只列出当前所选链的合约
  const contractsOnChain = useMemo(
    () => contracts.filter((c) => String(c.chainId) === fChainId),
    [contracts, fChainId],
  );

  const openCreate = () => {
    setCreateOpen(true);
    setFContractId('');
    setFHash('');
    setFFrom('');
    setFTo('');
    setFFn('');
    setFValue('');
    setFArgs('');
    setError(null);
  };

  const submitCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      let args: unknown = undefined;
      if (fArgs.trim()) {
        try {
          args = JSON.parse(fArgs);
        } catch {
          throw new Error('参数 JSON 不合法');
        }
      }
      await api.post('/transactions', {
        chainId: Number(fChainId),
        ...(fContractId ? { contractId: fContractId } : {}),
        hash: fHash.trim(),
        fromAddress: fFrom.trim(),
        ...(fTo.trim() ? { toAddress: fTo.trim() } : {}),
        ...(fFn.trim() ? { functionName: fFn.trim() } : {}),
        ...(fValue.trim() ? { value: fValue.trim() } : {}),
        ...(args !== undefined ? { args } : {}),
      });
      setCreateOpen(false);
      await refresh();
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message ?? '登记失败');
    } finally {
      setBusy(false);
    }
  };

  const openStatus = (tx: any) => {
    setStatusTarget(tx);
    setSStatus(tx.status === 'FAILED' ? 'FAILED' : 'CONFIRMED');
    setSGas('');
    setSGasPrice('');
    setSBlock('');
    setSReason('');
    setError(null);
  };

  const submitStatus = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/transactions/${statusTarget.id}/status`, {
        status: sStatus,
        ...(sStatus === 'CONFIRMED'
          ? {
              ...(sGas.trim() ? { gasUsed: sGas.trim() } : {}),
              ...(sGasPrice.trim() ? { gasPrice: sGasPrice.trim() } : {}),
              ...(sBlock.trim() ? { blockNumber: sBlock.trim() } : {}),
            }
          : { failureReason: sReason || '链上执行回退' }),
      });
      setStatusTarget(null);
      await refresh();
    } catch (e: any) {
      setError(e.response?.data?.message ?? '回填失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-6">
      <PageHeader title="交易" description="登记并回填组织关注的链上交易">
        {canManage ? <Button onClick={openCreate}>登记交易</Button> : null}
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        <Select className="w-44" value={chainFilter} onChange={(e) => { setPage(1); setChainFilter(e.target.value); }}>
          <option value="">全部链</option>
          {chains.map((c) => (
            <option key={c.chainId} value={c.chainId}>{c.name}</option>
          ))}
        </Select>
        <Select className="w-36" value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}>
          <option value="">全部状态</option>
          <option value="SUBMITTED">已提交</option>
          <option value="CONFIRMED">已确认</option>
          <option value="FAILED">失败</option>
        </Select>
        <Select className="w-56" value={contractFilter} onChange={(e) => { setPage(1); setContractFilter(e.target.value); }}>
          <option value="">全部合约</option>
          {contracts.map((c) => (
            <option key={c.id} value={c.id}>{c.name}（{shortAddr(c.address)}）</option>
          ))}
        </Select>
      </div>

      {items.length === 0 ? (
        <Empty text="暂无交易记录" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-medium">交易</th>
                <th className="px-4 py-3 font-medium">链 / 合约</th>
                <th className="px-4 py-3 font-medium">方向</th>
                <th className="px-4 py-3 font-medium">金额 (原生币)</th>
                <th className="px-4 py-3 font-medium">状态</th>
                <th className="px-4 py-3 font-medium">提交时间</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.map((tx) => (
                <tr key={tx.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{tx.functionName ?? '原生转账'}</div>
                    <div className="font-mono text-xs text-slate-400">{short(tx.hash)}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div>{chainName(tx.chainId)}</div>
                    <div className="text-xs text-slate-400">{tx.contract?.name ?? '—'}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {shortAddr(tx.fromAddress)} → {shortAddr(tx.toAddress)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {/* BigInt 以十进制字符串下发，ethers 负责按 18 位换算 */}
                    {formatEther(tx.value ?? '0')}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={TX_TONE[tx.status]}>{TX_LABEL[tx.status]}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatTime(tx.submittedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {canManage && tx.status !== 'CONFIRMED' ? (
                      <Button size="sm" variant="secondary" onClick={() => openStatus(tx)}>
                        回填结果
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3 mt-4 text-sm">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            上一页
          </Button>
          <span className="text-slate-500">{page} / {totalPages}（共 {total} 条）</span>
          <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            下一页
          </Button>
        </div>
      ) : null}

      {/* 登记交易 */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="登记交易" wide>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="所在链">
              <Select value={fChainId} onChange={(e) => { setFChainId(e.target.value); setFContractId(''); }}>
                {chains.map((c) => (
                  <option key={c.chainId} value={c.chainId}>{c.name}（{c.chainId}）</option>
                ))}
              </Select>
            </Field>
            <Field label="关联合约（可选）">
              <Select value={fContractId} onChange={(e) => setFContractId(e.target.value)}>
                <option value="">无</option>
                {contractsOnChain.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}（{shortAddr(c.address)}）</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="交易哈希">
            <Input className="font-mono" value={fHash} onChange={(e) => setFHash(e.target.value)} placeholder="0x…" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="from">
              <Input className="font-mono" value={fFrom} onChange={(e) => setFFrom(e.target.value)} placeholder="0x…" />
            </Field>
            <Field label="to（可选）">
              <Input className="font-mono" value={fTo} onChange={(e) => setFTo(e.target.value)} placeholder="0x…" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="方法名（可选）">
              <Input className="font-mono" value={fFn} onChange={(e) => setFFn(e.target.value)} placeholder="transfer" />
            </Field>
            <Field label="转账金额（可选，wei 十进制）">
              <Input className="font-mono" value={fValue} onChange={(e) => setFValue(e.target.value)} placeholder="1000000000000000000" />
            </Field>
          </div>
          <Field label="参数（可选，JSON）">
            <Textarea
              className="font-mono text-xs"
              rows={3}
              value={fArgs}
              onChange={(e) => setFArgs(e.target.value)}
              placeholder='["0xabc…", "1000000"]'
            />
          </Field>

          <InlineError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button onClick={submitCreate} disabled={busy || !fChainId || !fHash || !fFrom}>
              {busy ? '提交中…' : '登记'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* 回填执行结果 */}
      <Modal open={!!statusTarget} onClose={() => setStatusTarget(null)} title="回填交易结果">
        <div className="space-y-4">
          <Field label="执行结果">
            <Select value={sStatus} onChange={(e) => setSStatus(e.target.value as 'CONFIRMED' | 'FAILED')}>
              <option value="CONFIRMED">已确认</option>
              <option value="FAILED">失败</option>
            </Select>
          </Field>
          {sStatus === 'CONFIRMED' ? (
            <div className="grid grid-cols-1 gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Gas Used（可选）">
                  <Input className="font-mono" value={sGas} onChange={(e) => setSGas(e.target.value)} placeholder="21000" />
                </Field>
                <Field label="Gas Price（可选，wei）">
                  <Input className="font-mono" value={sGasPrice} onChange={(e) => setSGasPrice(e.target.value)} placeholder="20000000000" />
                </Field>
              </div>
              <Field label="区块高度（可选）">
                <Input className="font-mono" value={sBlock} onChange={(e) => setSBlock(e.target.value)} placeholder="19000000" />
              </Field>
            </div>
          ) : (
            <Field label="失败原因（可选）">
              <Input value={sReason} onChange={(e) => setSReason(e.target.value)} placeholder="execution reverted: …" />
            </Field>
          )}

          <InlineError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStatusTarget(null)}>取消</Button>
            <Button onClick={submitStatus} disabled={busy}>
              {busy ? '提交中…' : '确认回填'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
