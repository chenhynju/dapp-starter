/**
 * DApp Starter 合成数据种子。
 * 顺序：prisma migrate dev/db push → 本脚本（此时 RLS 尚未启用）→ scripts/enable-rls.ts
 *
 * 内容：
 *  - 全局菜单模板（DIR/MENU/BUTTON + perms）
 *  - 模板角色 OWNER/ADMIN/MEMBER/GUEST（organizationId=null）
 *  - EVM 链字典（主网/测试网）
 *  - 两组织、成员、登记合约、链上交易示例、邀请
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { ProvisioningService } from '../src/modules/provisioning/provisioning.service';

import 'dotenv/config';

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL } },
});
const provisioning = new ProvisioningService();
const PASSWORD = 'Passw0rd!';

// ==================== 菜单模板 ====================
type MenuSeed = {
  id: string;
  parentId: string | null;
  name: string;
  type: 'DIR' | 'MENU' | 'BUTTON';
  orderNum: number;
  path?: string;
  perms?: string;
  icon?: string;
};

const MENUS: MenuSeed[] = [
  { id: 'dir_dashboard', parentId: null, name: '概览', type: 'DIR', orderNum: 1, path: '/dashboard', icon: 'LayoutDashboard' },
  { id: 'menu_dashboard', parentId: 'dir_dashboard', name: '工作台', type: 'MENU', orderNum: 1, path: '', perms: 'dashboard:view' },

  { id: 'dir_web3', parentId: null, name: '链上资产', type: 'DIR', orderNum: 2, path: '/web3', icon: 'Blocks' },
  { id: 'menu_contracts', parentId: 'dir_web3', name: '合约', type: 'MENU', orderNum: 1, path: '/contracts', perms: 'contract:list', icon: 'FileCode2' },
  { id: 'btn_contract_manage', parentId: 'menu_contracts', name: '合约登记编辑', type: 'BUTTON', orderNum: 1, perms: 'contract:manage' },
  { id: 'menu_transactions', parentId: 'dir_web3', name: '交易', type: 'MENU', orderNum: 2, path: '/transactions', perms: 'transaction:list', icon: 'ArrowLeftRight' },
  { id: 'btn_tx_manage', parentId: 'menu_transactions', name: '登记/回填交易', type: 'BUTTON', orderNum: 1, perms: 'transaction:manage' },

  { id: 'dir_org', parentId: null, name: '组织管理', type: 'DIR', orderNum: 3, path: '/org', icon: 'Users' },
  { id: 'menu_members', parentId: 'dir_org', name: '成员', type: 'MENU', orderNum: 1, path: '/members', perms: 'member:list' },
  { id: 'btn_member_role', parentId: 'menu_members', name: '分配角色', type: 'BUTTON', orderNum: 1, perms: 'member:assign-role' },
  { id: 'btn_member_remove', parentId: 'menu_members', name: '停用/移除成员', type: 'BUTTON', orderNum: 2, perms: 'member:remove' },
  { id: 'menu_invitations', parentId: 'dir_org', name: '邀请', type: 'MENU', orderNum: 2, path: '/invitations', perms: 'invite:list' },
  { id: 'btn_invite_send', parentId: 'menu_invitations', name: '发起邀请', type: 'BUTTON', orderNum: 1, perms: 'invite:send' },
  { id: 'btn_invite_revoke', parentId: 'menu_invitations', name: '撤销邀请', type: 'BUTTON', orderNum: 2, perms: 'invite:revoke' },
  { id: 'menu_roles', parentId: 'dir_org', name: '角色', type: 'MENU', orderNum: 3, path: '/roles', perms: 'role:list' },
  { id: 'btn_role_add', parentId: 'menu_roles', name: '角色新增', type: 'BUTTON', orderNum: 1, perms: 'role:add' },
  { id: 'btn_role_edit', parentId: 'menu_roles', name: '角色编辑', type: 'BUTTON', orderNum: 2, perms: 'role:edit' },
  { id: 'btn_role_remove', parentId: 'menu_roles', name: '角色删除', type: 'BUTTON', orderNum: 3, perms: 'role:remove' },
  { id: 'btn_role_assign', parentId: 'menu_roles', name: '角色授权', type: 'BUTTON', orderNum: 4, perms: 'role:assign-menu' },

  { id: 'dir_system', parentId: null, name: '系统', type: 'DIR', orderNum: 4, path: '/system', icon: 'Settings' },
  { id: 'menu_audit', parentId: 'dir_system', name: '审计日志', type: 'MENU', orderNum: 1, path: '/audit', perms: 'audit:list', icon: 'ScrollText' },
];

// ==================== 模板角色 ====================
const ALL_MENU_IDS = MENUS.map((m) => m.id);

type RoleSeed = {
  key: string;
  name: string;
  sort: number;
  dataScope: 'ALL' | 'SELF';
  menuIds: string[];
  remark: string;
};

const ROLES: RoleSeed[] = [
  {
    key: 'OWNER',
    name: '组织拥有者',
    sort: 1,
    dataScope: 'ALL',
    menuIds: ALL_MENU_IDS,
    remark: '不可删除的保留角色，拥有全部权限',
  },
  {
    key: 'ADMIN',
    name: '组织管理员',
    sort: 2,
    dataScope: 'ALL',
    menuIds: ALL_MENU_IDS,
    remark: '受托管理组织成员、合约与交易',
  },
  {
    key: 'MEMBER',
    name: '普通成员',
    sort: 3,
    dataScope: 'SELF',
    menuIds: [
      'dir_dashboard', 'menu_dashboard',
      'dir_web3', 'menu_contracts', 'btn_contract_manage', 'menu_transactions', 'btn_tx_manage',
      'dir_org', 'menu_members',
    ],
    remark: '可登记合约与交易，只读成员列表',
  },
  {
    key: 'GUEST',
    name: '访客',
    sort: 4,
    dataScope: 'SELF',
    menuIds: [
      'dir_dashboard', 'menu_dashboard',
      'dir_web3', 'menu_contracts', 'menu_transactions',
    ],
    remark: '只读浏览合约与交易',
  },
];

// ==================== EVM 链字典 ====================
const CHAINS = [
  { chainId: 1, slug: 'mainnet', name: 'Ethereum Mainnet', currency: 'ETH', explorerUrl: 'https://etherscan.io', testnet: false, sort: 10 },
  { chainId: 11155111, slug: 'sepolia', name: 'Sepolia Testnet', currency: 'SepoliaETH', explorerUrl: 'https://sepolia.etherscan.io', testnet: true, sort: 90 },
  { chainId: 8453, slug: 'base', name: 'Base', currency: 'ETH', explorerUrl: 'https://basescan.org', testnet: false, sort: 20 },
  { chainId: 84532, slug: 'base-sepolia', name: 'Base Sepolia Testnet', currency: 'ETH', explorerUrl: 'https://sepolia.basescan.org', testnet: true, sort: 91 },
  { chainId: 10, slug: 'optimism', name: 'OP Mainnet', currency: 'ETH', explorerUrl: 'https://optimistic.etherscan.io', testnet: false, sort: 30 },
  { chainId: 42161, slug: 'arbitrum', name: 'Arbitrum One', currency: 'ETH', explorerUrl: 'https://arbiscan.io', testnet: false, sort: 40 },
  { chainId: 137, slug: 'polygon', name: 'Polygon PoS', currency: 'POL', explorerUrl: 'https://polygonscan.com', testnet: false, sort: 50 },
  { chainId: 56, slug: 'bsc', name: 'BNB Smart Chain', currency: 'BNB', explorerUrl: 'https://bscscan.com', testnet: false, sort: 60 },
];

// 极简 ERC-20 ABI，供前端合约读写示例
const ERC20_ABI = [
  { constant: true, inputs: [{ name: '', type: 'address' }], name: 'balanceOf', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { constant: true, inputs: [], name: 'decimals', outputs: [{ name: '', type: 'uint8' }], stateMutability: 'view', type: 'function' },
  { constant: true, inputs: [], name: 'symbol', outputs: [{ name: '', type: 'string' }], stateMutability: 'view', type: 'function' },
  { constant: false, inputs: [
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
  ], name: 'transfer', outputs: [{ name: '', type: 'bool' }], stateMutability: 'nonpayable', type: 'function' },
];

async function main() {
  console.log('→ 清空全部业务表 ...');
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      sys_user_oauth, web3_wallet, onchain_transaction, onchain_contract, chain_chain,
      org_membership_role, org_membership, sys_role_menu, sys_role, sys_menu,
      org_invitation, sys_email_verification_token, sys_password_reset_token,
      sys_oper_log, sys_outbox, org_organization, sys_user
    RESTART IDENTITY CASCADE
  `);

  console.log('→ 写入全局菜单模板 ...');
  await prisma.menu.createMany({
    data: MENUS.map((m) => ({
      id: m.id,
      parentId: m.parentId,
      name: m.name,
      type: m.type,
      orderNum: m.orderNum,
      path: m.path ?? null,
      perms: m.perms ?? null,
      icon: m.icon ?? '#',
    })),
  });

  console.log('→ 写入模板角色 ...');
  for (const r of ROLES) {
    await prisma.role.create({
      data: {
        organizationId: null,
        name: r.name,
        key: r.key,
        sort: r.sort,
        dataScope: r.dataScope,
        status: 'NORMAL',
        remark: r.remark,
        menus: { create: r.menuIds.map((menuId) => ({ menuId })) },
      },
    });
  }

  console.log('→ 写入 EVM 链字典 ...');
  await prisma.chain.createMany({
    data: CHAINS.map((c) => ({
      chainId: c.chainId,
      slug: c.slug,
      name: c.name,
      currency: c.currency,
      rpcUrl: null,
      explorerUrl: c.explorerUrl,
      testnet: c.testnet,
      sort: c.sort,
      status: 'NORMAL' as const,
    })),
  });

  console.log('→ 写入用户 ...');
  const hash = await bcrypt.hash(PASSWORD, 10);
  const users = await Promise.all(
    [
      { email: 'owner@acme.dev', name: '陈知微' },
      { email: 'admin@acme.dev', name: '柯博文' },
      { email: 'member@acme.dev', name: '陆小鹿' },
      { email: 'owner@globex.dev', name: '高行远' },
      { email: 'guest@globex.dev', name: '夏知秋' },
      { email: 'chenhynju@gmail.com', name: '平台超管', isPlatformAdmin: true },
    ].map((u) =>
      prisma.user.create({
        data: {
          email: u.email,
          name: u.name,
          passwordHash: hash,
          emailVerifiedAt: new Date(),
          isPlatformAdmin: u.isPlatformAdmin ?? false,
        },
      }),
    ),
  );
  const [acmeOwner, acmeAdmin, acmeMember, globexOwner, globexGuest, platformAdmin] = users;

  console.log('→ 写入两组织 / 成员 / 合约 / 交易 ...');
  await prisma.$transaction(async (tx) => {
    // ---------- Acme ----------
    const acme = await tx.organization.create({
      data: { name: 'Acme 链上工坊', slug: 'acme', status: 'ACTIVE' },
    });
    const acmeRoles = await provisioning.cloneTemplateRoles(tx, acme.id);

    for (const [user, key] of [
      [acmeOwner, 'OWNER'],
      [acmeAdmin, 'ADMIN'],
      [acmeMember, 'MEMBER'],
    ] as const) {
      const ms = await tx.membership.create({
        data: { organizationId: acme.id, userId: user.id, status: 'ACTIVE' },
      });
      await tx.membershipRole.create({
        data: { membershipId: ms.id, roleId: acmeRoles.get(key)! },
      });
    }

    // 所有者的演示钱包
    await tx.wallet.create({
      data: {
        userId: acmeOwner.id,
        address: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
        label: 'Hardhat #0',
        lastConnectedAt: new Date(),
      },
    });

    const usdc = await tx.contract.create({
      data: {
        organizationId: acme.id,
        chainId: 1,
        address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
        name: 'USD Coin',
        abi: ERC20_ABI as unknown as object,
        symbol: 'USDC',
        watch: true,
        createdById: acmeOwner.id,
      },
    });
    await tx.contract.create({
      data: {
        organizationId: acme.id,
        chainId: 11155111,
        address: '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238',
        name: 'Sepolia 测试代币',
        abi: ERC20_ABI as unknown as object,
        symbol: 'TST',
        watch: false,
        createdById: acmeAdmin.id,
      },
    });

    await tx.transaction.createMany({
      data: [
        {
          organizationId: acme.id,
          chainId: 1,
          contractId: usdc.id,
          hash: '0x' + 'a1'.repeat(32),
          fromAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
          toAddress: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
          functionName: 'transfer',
          args: { to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8', value: '10000000' },
          value: 0n,
          gasUsed: 61234n,
          blockNumber: 21000000n,
          status: 'CONFIRMED',
          createdById: acmeOwner.id,
          confirmedAt: new Date(),
        },
        {
          organizationId: acme.id,
          chainId: 11155111,
          hash: '0x' + 'b2'.repeat(32),
          fromAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
          toAddress: '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238',
          status: 'SUBMITTED',
          createdById: acmeAdmin.id,
        },
      ],
    });

    // 邀请：待接受 / 已过期 / 已撤销
    const invites: Array<{ email: string; roleKey: string; rawToken: string; status: 'PENDING' | 'REVOKED'; expiresAt: Date }> = [
      { email: 'newhire@acme.dev', roleKey: 'MEMBER', rawToken: 'raw-token-newhire-pending-0001', status: 'PENDING', expiresAt: new Date(Date.now() + 7 * 864e5) },
      { email: 'late@acme.dev', roleKey: 'GUEST', rawToken: 'raw-token-late-expired-0002', status: 'PENDING', expiresAt: new Date(Date.now() - 2 * 864e5) },
      { email: 'revoked@acme.dev', roleKey: 'GUEST', rawToken: 'raw-token-revoked-0003', status: 'REVOKED', expiresAt: new Date(Date.now() + 5 * 864e5) },
    ];
    for (const inv of invites) {
      await tx.invitation.create({
        data: {
          organizationId: acme.id,
          email: inv.email,
          roleId: acmeRoles.get(inv.roleKey)!,
          tokenHash: createHash('sha256').update(inv.rawToken).digest('hex'),
          expiresAt: inv.expiresAt,
          status: inv.status,
          invitedById: acmeOwner.id,
        },
      });
    }

    // ---------- Globex ----------
    const globex = await tx.organization.create({
      data: { name: 'Globex DAO Ops', slug: 'globex', status: 'ACTIVE' },
    });
    const globexRoles = await provisioning.cloneTemplateRoles(tx, globex.id);
    for (const [user, key] of [
      [globexOwner, 'OWNER'],
      [globexGuest, 'GUEST'],
    ] as const) {
      const ms = await tx.membership.create({
        data: { organizationId: globex.id, userId: user.id, status: 'ACTIVE' },
      });
      await tx.membershipRole.create({
        data: { membershipId: ms.id, roleId: globexRoles.get(key)! },
      });
    }
    await tx.contract.create({
      data: {
        organizationId: globex.id,
        chainId: 8453,
        address: '0x4200000000000000000000000000000000000006',
        name: 'WETH on Base',
        abi: ERC20_ABI as unknown as object,
        symbol: 'WETH',
        watch: true,
        createdById: globexOwner.id,
      },
    });

    // ---------- 平台超管自有组织 ----------
    const platform = await tx.organization.create({
      data: { name: '平台运营空间', slug: 'platform', status: 'ACTIVE' },
    });
    const platformRoles = await provisioning.cloneTemplateRoles(tx, platform.id);
    const platformMs = await tx.membership.create({
      data: { organizationId: platform.id, userId: platformAdmin.id, status: 'ACTIVE' },
    });
    await tx.membershipRole.create({
      data: { membershipId: platformMs.id, roleId: platformRoles.get('OWNER')! },
    });
  });

  console.log('\n✅ seed 完成');
  console.log('────────────────────────────────────────────');
  console.log('账号（密码均为', PASSWORD, '）:');
  console.log('  Acme   owner@acme.dev / admin@acme.dev / member@acme.dev');
  console.log('  Globex owner@globex.dev / guest@globex.dev');
  console.log('  平台超管 chenhynju@gmail.com');
  console.log('钱包 SIWE: POST /api/v1/auth/wallet/nonce → /auth/wallet/verify');
  console.log('邀请原始 token（accept 时提交）:');
  console.log('  待接受: raw-token-newhire-pending-0001  (newhire@acme.dev)');
  console.log('  已过期: raw-token-late-expired-0002     (late@acme.dev)');
  console.log('  已撤销: raw-token-revoked-0003           (revoked@acme.dev)');
  console.log('────────────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
