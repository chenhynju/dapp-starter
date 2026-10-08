# DApp Starter

多租户 DApp 全栈底座：**SIWE 钱包登录 + 多租户 RBAC + 链上合约/交易跟踪**。
在 TeamSpace 多租户内核（NestJS + Prisma + PostgreSQL RLS + Next.js）上裁剪而来，预置 **viem / wagmi / ethers** 三大前端链上库，开箱即可作为 Web3 应用起点。

## 技术栈

| 层 | 技术 |
| --- | --- |
| API | NestJS 10、Prisma 5、PostgreSQL 16（行级安全 RLS）、Redis、Socket.IO |
| Web | Next.js 14（App Router）、React 18、Tailwind、zustand、axios |
| Web3 | viem 2（SIWE 验签 + 地址归一化）、wagmi 2 + TanStack Query（连接/签名）、ethers 6（金额格式化等） |
| 基础设施 | pnpm workspace、Docker Compose、GitHub Actions、embedded-postgres（本地零依赖起库） |

## 目录结构

```
apps/
  api/                 NestJS API
    prisma/schema.prisma   数据模型（身份 / RBAC / web3 三张表）
    prisma/seed.ts         演示数据（8 条链字典、合约、交易）
    scripts/
      start-postgres.ts    embedded-postgres 本地起库（端口 5434）
      create-app-role.ts   最小权限应用角色 dapp_app（NOBYPASSRLS）
      enable-rls.ts        全表 RLS 策略
    src/modules/
      wallet/              POST /auth/wallet/nonce|verify|bind
      chains/              GET /chains（全局链字典，不启用 RLS）
      contracts/           合约 CRUD（contract:list / contract:manage）
      transactions/        交易登记与结果回填（transaction:list / transaction:manage）
      auth users organizations memberships roles invitations audit realtime
  web/                 Next.js 前端
    src/lib/wagmi.ts           wagmi 配置（mainnet/base/optimism/arbitrum/polygon/bsc/sepolia…）
    src/lib/use-siwe-login.ts  SIWE 登录 / 绑定 hook
    src/app/(app)/contracts|transactions|wallets/
deploy/init-db.sql     生产库初始化（角色 + 数据库 + 授权）
docker-compose.yml     本地 PostgreSQL + Redis
```

## 快速开始

### 1. 安装依赖

```bash
pnpm install
```

### 2. 启动本地 PostgreSQL（任选其一）

```bash
# 方式 A：embedded-postgres，无需本机安装 PG（数据目录 ./.pgdata-dapp，端口 5434）
pnpm db:start

# 方式 B：Docker
docker compose up -d
```

复制环境变量：

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

### 3. 迁移、种子、角色与 RLS

```bash
pnpm db:migrate   # 需 DATABASE_ADMIN_URL（superuser）
pnpm db:seed      # 演示数据
pnpm db:role      # 创建 dapp_app 最小权限角色
pnpm db:rls       # 启用全部 RLS 策略
```

> 生产环境应用使用 `DATABASE_URL`（dapp_app）连接；迁移与种子使用 `DATABASE_ADMIN_URL`。
> dapp_app 为 `NOSUPERUSER NOBYPASSRLS`，所有租户隔离必须通过 RLS 策略校验。

### 4. 启动

```bash
pnpm dev    # api :3001，web :3000
```

演示账号：`owner@acme.com` / `Passw0rd!`；也可用 MetaMask 直接「连接钱包登录」
（首次用新地址签名会自动开通账号与个人组织）。Hardhat 示例地址 `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`。

## SIWE 登录流程（EIP-4361）

1. 前端 wagmi 连接钱包取得 address / chainId；
2. `POST /auth/wallet/nonce` → 服务端用 viem 生成 10 分钟一次性 nonce（无主钱包先建行）；
3. 前端 `generateSiweMessage`（viem/siwe）组消息，`signMessageAsync` 唤起钱包签名；
4. `POST /auth/wallet/verify` → 服务端校验 domain 与 nonce、验签：
   - 已绑定用户：签发 JWT 并更新 `lastConnectedAt`；
   - 新地址：事务内开通无密码用户 + 个人组织（OWNER）+ 回填钱包归属。
5. 已登录用户可在「我的钱包」页 `POST /auth/wallet/bind` 追加绑定，或 DELETE 解绑。

## 多租户与权限模型

- 所有业务查询显式带 `organizationId`，并在事务内 `SET LOCAL app.current_org_id / app.current_user_id`，PG RLS 是最后防御层（`ENABLE ROW LEVEL SECURITY` + `FORCE`）。
- 请求经全局 `JwtAuthGuard`，组织上下文由 `x-organization-id` 头经 `OrgContextGuard` 反查成员身份与菜单权限；`@RequirePermissions('contract:manage')` 声明按钮级权限；OWNER 放行全部。
- `chain_chain` 是**全局字典表不启用 RLS**；`web3_wallet` 为用户级资源，使用独立的 wallet_auth 策略通道。
- 所有写操作在 SAVEPOINT 内追加 `sys_oper_log` 审计（操作人、前后值、trace_id、IP）。

## 链上数据约定

- 地址统一用 viem `getAddress()` 校验并**小写入库**（EVM 大小写不敏感）。
- 链以 `chainId: Int` 为主键（非自增 id），合约/交易外键直接引用 chainId。
- BigInt（value/gas/gasPrice/blockNumber）在 API 边界以**十进制字符串**传输（`main.ts` 注册了 BigInt.toJSON），前端用 ethers `formatEther` 等换算。
- 交易登记按 `(chainId, hash)` 幂等；删除合约时关联交易 `contractId` 置空保留。

## 环境变量

见 `apps/api/.env.example` 与 `apps/web/.env.example`。
钱包连接默认只需浏览器注入钱包；需要 WalletConnect 扫码时到 [Reown Cloud](https://cloud.reown.com) 申请 Project ID 填入 `NEXT_PUBLIC_WC_PROJECT_ID`。

## 后续可扩展方向

- 用 viem `watchContractEvent` / 索引器（Ponder、The Graph）把链上事件自动落库为交易记录；
- 多签 / Session Key、Gas 代付（ERC-4337）；
- NFT 资产视图、Token 余额聚合。
