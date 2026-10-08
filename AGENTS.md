# DApp Starter — AI 编程指引

## 项目定位

多租户 DApp 全栈底座：SIWE 钱包登录（viem 验签）+ 多租户 RBAC（PG RLS）+ 合约/交易跟踪。
前端链上库固定为 **viem / wagmi / ethers 三件套**，新增链上能力优先复用三者，不要引入第二套连接/签名库。

## 常用命令（均在仓库根执行）

```bash
pnpm install
pnpm db:start       # embedded-postgres，:5434，数据目录 .pgdata-dapp
pnpm db:migrate     # prisma migrate dev（DATABASE_ADMIN_URL）
pnpm db:seed        # 种子数据
pnpm db:role        # dapp_app 最小权限角色
pnpm db:rls         # RLS 策略
pnpm dev            # api :3001 + web :3000
pnpm lint           # api: tsc --noEmit；web: next lint
pnpm build
```

## 不可忽略的工程规则

- **多租户双保险**：应用层显式带 `organizationId`；事务内经 `PrismaService.withOrg/withUser/withWalletLookup` 设置 GUC，RLS（ENABLE + FORCE）是防御层。新增租户表必须：schema 加 `organizationId` → `enable-rls.ts` 加策略 → seed TRUNCATE 清单登记。
- **链标识**：`chain_chain` 以 `chainId: Int` 为业务主键，全局表不走 RLS、chains 服务不要包 withOrg；合约/交易外键引用 chainId。
- **地址**：服务端一律 viem `getAddress()` 校验后**小写**；不要信任前端传的大小写。
- **BigInt**：API 边界（value/gas/gasPrice/blockNumber）用十进制字符串，`main.ts` 已注册 toJSON；前端用 ethers `formatEther` / viem `formatUnits` 换算。
- **PG 事务内唯一冲突（P2002/25P02）不可 try/catch 重试**：slug 等用「先 SELECT 占用集合再挑选」法（见 wallet.service createOrgWithUniqueSlug）。
- **审计**：写操作在同一事务 SAVEPOINT 内 `AuditService.record`；不能删除最后一个 ACTIVE OWNER。
- **守卫范式**：控制器 `@UseGuards(OrgContextGuard, PermissionsGuard)` + `@RequirePermissions('code')`；公开路由必须显式 `@Public()`（全局 JwtAuthGuard 默认拦截）。
- 权限点（菜单/按钮 perms）三处同步：`prisma/seed.ts` 菜单 → 后端注解 → 前端 `hasPerm('code')`。

## SIWE 改动注意

- 后端从 `viem/siwe` 导入 `generateNonce / parseSiweMessage / verifySiweMessage`；前端用 `viem/siwe` 的 `generateSiweMessage`。
- 期望 domain 取 `WEB_URL` 的 host；nonce 10 分钟一次性，验签后立即清空。
- 新地址自动开通（无密码用户 + 个人组织 OWNER）必须走 `prisma.provision` 事务。

## 交付要求

技术命令只从 package.json 脚本读取，禁止编造运行结果；改动后至少跑 `pnpm lint` 与 web `next build`。
原始凭据（RPC key、WC Project ID、私钥、.env）不入仓库；真实链上交易与生产发布按用户具体授权。
