'use client';
import { useCallback, useEffect, useState } from 'react';
import PageHeader from '@/components/PageHeader';
import {
  Card, Button, Badge, Modal, Input, Select, Field, Textarea, Empty, InlineError,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';

function shortAddr(a: string) {
  return `${a.slice(0, 8)}…${a.slice(-6)}`;
}

export default function ContractsPage() {
  const hasPerm = useAuthStore((s) => s.hasPerm);
  const canManage = hasPerm('contract:manage');

  const [chains, setChains] = useState<any[]>([]);
  const [list, setList] = useState<any[]>([]);
  const [chainFilter, setChainFilter] = useState('');
  const [target, setTarget] = useState<any | null>(null); // null=关闭, 'new'=新建, object=编辑
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 表单
  const [chainId, setChainId] = useState('');
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [watch, setWatch] = useState(true);
  const [abiText, setAbiText] = useState('');

  const refresh = useCallback(async () => {
    const { data } = await api.get('/contracts', {
      params: chainFilter ? { chainId: chainFilter } : {},
    });
    setList(Array.isArray(data) ? data : []);
  }, [chainFilter]);

  useEffect(() => {
    api.get('/chains').then((r) => setChains(r.data)).catch(() => setChains([]));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const chainName = (id: number) => chains.find((c) => c.chainId === id)?.name ?? `#${id}`;

  const openCreate = () => {
    setTarget('new');
    setChainId(chains[0]?.chainId ? String(chains[0].chainId) : '');
    setAddress('');
    setName('');
    setSymbol('');
    setWatch(true);
    setAbiText('');
    setError(null);
  };

  const openEdit = (c: any) => {
    setTarget(c);
    setChainId(String(c.chainId));
    setAddress(c.address);
    setName(c.name);
    setSymbol(c.symbol ?? '');
    setWatch(c.watch);
    setAbiText(c.abi ? JSON.stringify(c.abi, null, 2) : '');
    setError(null);
  };

  const parseAbi = () => {
    const text = abiText.trim();
    if (!text) return undefined;
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error('ABI 需为 JSON 数组');
      return parsed;
    } catch (e: any) {
      throw new Error(`ABI JSON 不合法：${e.message}`);
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const abi = parseAbi();
      const payload: any = { name, symbol: symbol || null, watch };
      if (abi !== undefined) payload.abi = abi;

      if (target === 'new') {
        await api.post('/contracts', {
          chainId: Number(chainId),
          address,
          name,
          symbol: symbol || null,
          watch,
          ...(abi !== undefined ? { abi } : {}),
        });
      } else {
        await api.patch(`/contracts/${target.id}`, payload);
      }
      setTarget(null);
      await refresh();
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message ?? '保存失败');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: any) => {
    if (!confirm(`确认删除合约「${c.name}」？关联交易记录会保留但不再归属此合约。`)) return;
    try {
      await api.delete(`/contracts/${c.id}`);
      await refresh();
    } catch (e: any) {
      alert(e.response?.data?.message ?? '删除失败');
    }
  };

  return (
    <div className="p-6">
      <PageHeader title="合约" description="按组织登记并跟踪关注的链上合约">
        {canManage ? <Button onClick={openCreate}>登记合约</Button> : null}
      </PageHeader>

      <div className="mb-4 w-56">
        <Select value={chainFilter} onChange={(e) => setChainFilter(e.target.value)}>
          <option value="">全部链</option>
          {chains.map((c) => (
            <option key={c.chainId} value={c.chainId}>
              {c.name}{c.testnet ? '（测试网）' : ''}
            </option>
          ))}
        </Select>
      </div>

      {list.length === 0 ? (
        <Empty text="尚未登记合约" />
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-medium">合约</th>
                <th className="px-4 py-3 font-medium">链</th>
                <th className="px-4 py-3 font-medium">地址</th>
                <th className="px-4 py-3 font-medium">交易数</th>
                <th className="px-4 py-3 font-medium">关注</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{c.name}</div>
                    {c.symbol ? <div className="text-xs text-slate-400">{c.symbol}</div> : null}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{chainName(c.chainId)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500" title={c.address}>
                    {shortAddr(c.address)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c._count?.transactions ?? 0}</td>
                  <td className="px-4 py-3">
                    {c.watch ? <Badge tone="green">关注中</Badge> : <Badge>未关注</Badge>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      {canManage ? (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => openEdit(c)}>
                            编辑
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => remove(c)}>
                            删除
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={target === 'new' ? '登记合约' : `编辑合约 · ${target?.name ?? ''}`}
        wide
      >
        <div className="space-y-4">
          <Field label="所在链">
            <Select value={chainId} onChange={(e) => setChainId(e.target.value)} disabled={target !== 'new'}>
              {chains.map((c) => (
                <option key={c.chainId} value={c.chainId}>
                  {c.name}（{c.chainId}）
                </option>
              ))}
            </Select>
          </Field>
          <Field label="合约地址" hint="EIP-55 校验或全小写均可，服务端统一归一化">
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="0x…"
              disabled={target !== 'new'}
              className="font-mono"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="名称">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="USDC" />
            </Field>
            <Field label="符号（可选）">
              <Input value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="USDC" />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={watch} onChange={(e) => setWatch(e.target.checked)} />
            持续关注（纳入链上事件监听范围）
          </label>
          <Field label="ABI（可选）" hint="粘贴 JSON ABI 数组，供前端 ethers/viem 编码调用">
            <Textarea
              value={abiText}
              onChange={(e) => setAbiText(e.target.value)}
              rows={6}
              className="font-mono text-xs"
              placeholder='[{"type":"function","name":"transfer", ...}]'
            />
          </Field>

          <InlineError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTarget(null)}>
              取消
            </Button>
            <Button onClick={save} disabled={busy || !chainId || !address || !name}>
              {busy ? '保存中…' : '保存'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
