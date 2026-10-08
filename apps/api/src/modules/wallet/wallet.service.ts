import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getAddress, recoverMessageAddress, type Hex } from 'viem';
import { generateSiweNonce, parseSiweMessage } from 'viem/siwe';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { ProvisioningService } from '../provisioning/provisioning.service';
import { AuditService, BusinessType } from '../audit/audit.service';
import { WalletNonceDto, WalletVerifyDto } from './dto/wallet.dto';

const NONCE_TTL_MS = 10 * 60 * 1000;

/**
 * EIP-4361（SIWE）钱包登录。
 * 流程：POST /auth/wallet/nonce 取挑战 nonce（10 分钟）→ 钱包签名
 *      → POST /auth/wallet/verify 验签 → 签发平台 JWT。
 * 新地址首登自动开通 User（无密码）+ 个人组织（OWNER）。
 */
@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly auth: AuthService,
    private readonly provisioning: ProvisioningService,
    private readonly audit: AuditService,
  ) {}

  /** 归一化 EVM 地址：EIP-55 校验非法地址会抛错，统一以小写入库/比较 */
  private normalizeAddress(raw: string): string {
    try {
      return getAddress(raw).toLowerCase();
    } catch {
      throw new BadRequestException({ code: 'ADDRESS_INVALID', message: '钱包地址格式不正确' });
    }
  }

  /** SIWE 消息的期望域，取自 WEB_URL（如 localhost:3000） */
  private expectedDomain(): string {
    const webUrl = this.config.get<string>('WEB_URL') ?? 'http://localhost:3000';
    return new URL(webUrl).host;
  }

  /** 发起挑战：为地址生成/刷新一次性 nonce。新地址先挂无主钱包行。 */
  async issueNonce(dto: WalletNonceDto) {
    const address = this.normalizeAddress(dto.address);
    const nonce = generateSiweNonce();
    const expiresAt = new Date(Date.now() + NONCE_TTL_MS);

    await this.prisma.withWalletLookup(async (tx) => {
      const existing = await tx.wallet.findUnique({ where: { address } });
      if (existing) {
        await tx.wallet.update({
          where: { id: existing.id },
          data: { nonce, nonceExpiresAt: expiresAt },
        });
      } else {
        await tx.wallet.create({
          data: { address, nonce, nonceExpiresAt: expiresAt },
        });
      }
    });

    return {
      nonce,
      expiresAt,
      domain: this.expectedDomain(),
      // 便于前端直接拼接 SIWE 消息（也可使用 viem.generateSiweMessage）
      uri: this.config.get<string>('WEB_URL') ?? 'http://localhost:3000',
    };
  }

  /**
   * 校验 SIWE 挑战并返回钱包行（含 user）。
   * nonce 消费由调用方在后续事务中清空（verify / bind 语义不同）。
   */
  private async authenticateChallenge(dto: WalletVerifyDto) {
    let parsed: ReturnType<typeof parseSiweMessage>;
    try {
      parsed = parseSiweMessage(dto.message);
    } catch {
      throw new UnauthorizedException({ code: 'SIWE_INVALID', message: '登录消息格式不正确' });
    }
    if (!parsed.address || !parsed.nonce) {
      throw new UnauthorizedException({ code: 'SIWE_INVALID', message: '登录消息缺少必要字段' });
    }
    const address = this.normalizeAddress(parsed.address);

    const wallet = await this.prisma.withWalletLookup((tx) =>
      tx.wallet.findUnique({
        where: { address },
        include: { user: true },
      }),
    );
    if (!wallet || !wallet.nonce || !wallet.nonceExpiresAt) {
      throw new UnauthorizedException({ code: 'NONCE_MISSING', message: '请先获取登录随机数' });
    }
    if (wallet.nonceExpiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException({ code: 'NONCE_EXPIRED', message: '登录随机数已过期，请重新获取' });
    }

    // 字段校验：域名 / nonce / 消息有效期
    if (parsed.domain !== this.expectedDomain()) {
      throw new UnauthorizedException({ code: 'SIWE_DOMAIN_MISMATCH', message: '登录消息域名不匹配' });
    }
    if (parsed.nonce !== wallet.nonce) {
      throw new UnauthorizedException({ code: 'NONCE_MISMATCH', message: '登录随机数不匹配' });
    }
    const nowMs = Date.now();
    if (parsed.expirationTime && parsed.expirationTime.getTime() < nowMs) {
      throw new UnauthorizedException({ code: 'SIWE_EXPIRED', message: '登录消息已过期' });
    }
    if (parsed.notBefore && parsed.notBefore.getTime() > nowMs) {
      throw new UnauthorizedException({ code: 'SIWE_NOT_BEFORE', message: '登录消息尚未生效' });
    }

    // EOA 本地恢复签名地址（离线计算，无需 RPC；ERC-1271 合约钱包不在底座范围）
    let recovered: string | null = null;
    try {
      recovered = (
        await recoverMessageAddress({ message: dto.message, signature: dto.signature as Hex })
      ).toLowerCase();
    } catch (e) {
      this.logger.warn(`SIWE recover error: ${(e as Error).message}`);
    }
    if (recovered !== address) {
      throw new UnauthorizedException({ code: 'SIGNATURE_INVALID', message: '钱包签名验证失败' });
    }
    return wallet;
  }

  /** 验签登录 / 自动开通 */
  async verify(dto: WalletVerifyDto, meta: { traceId: string; ip: string }) {
    const wallet = await this.authenticateChallenge(dto);
    const address = wallet.address;
    const now = new Date();

    // 已绑定用户：直接登录
    if (wallet.userId && wallet.user) {
      if (wallet.user.status === 'DISABLED') {
        throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: '账号已停用' });
      }
      await this.prisma.withWalletLookup((tx) =>
        tx.wallet.update({
          where: { id: wallet.id },
          data: { nonce: null, nonceExpiresAt: null, lastConnectedAt: now },
        }),
      );
      return this.auth.issueToken(wallet.user);
    }

    // 新地址：开通用户 + 个人组织（OWNER），回填钱包归属
    const user = await this.prisma.provision(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: `${address}@wallet.local`,
          passwordHash: null,
          name: `${address.slice(0, 6)}…${address.slice(-4)}`,
          emailVerifiedAt: now,
        },
      });

      const org = await this.createOrgWithUniqueSlug(tx, `${u.name} 的空间`);
      await tx.$executeRaw`SELECT set_config('app.current_org_id', ${org.id}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${u.id}, true)`;

      const roleMap = await this.provisioning.cloneTemplateRoles(tx, org.id);
      const membership = await tx.membership.create({
        data: { organizationId: org.id, userId: u.id, status: 'ACTIVE' },
      });
      await tx.membershipRole.create({
        data: { membershipId: membership.id, roleId: roleMap.get('OWNER')! },
      });

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { userId: u.id, nonce: null, nonceExpiresAt: null, lastConnectedAt: now },
      });

      await this.audit.record(tx, {
        organizationId: org.id,
        actorId: u.id,
        title: '钱包登录开通',
        businessType: BusinessType.INSERT,
        action: 'auth:wallet:register',
        resourceType: 'Wallet',
        resourceId: wallet.id,
        after: { address },
        traceId: meta.traceId,
        ip: meta.ip,
        requestMethod: 'POST',
      });

      return u;
    });

    return this.auth.issueToken(user);
  }

  /** 已登录用户：把通过 SIWE 挑战的钱包绑定到自己名下 */
  async bind(userId: string, dto: WalletVerifyDto) {
    const wallet = await this.authenticateChallenge(dto);

    if (wallet.userId === userId) {
      return { id: wallet.id, address: wallet.address, bound: true };
    }
    if (wallet.userId) {
      throw new ConflictException({ code: 'WALLET_BOUND', message: '该钱包已绑定其他账号' });
    }

    await this.prisma.withWalletLookup((tx) =>
      tx.wallet.update({
        where: { id: wallet.id },
        data: {
          userId,
          nonce: null,
          nonceExpiresAt: null,
          lastConnectedAt: new Date(),
        },
      }),
    );
    return { id: wallet.id, address: wallet.address, bound: true };
  }

  /** 解绑当前用户名下的钱包（删除钱包行，不影响链上资产） */
  async unbind(userId: string, walletId: string) {
    const deleted = await this.prisma.withWalletLookup((tx) =>
      tx.wallet.deleteMany({ where: { id: walletId, userId } }),
    );
    if (deleted.count === 0) {
      throw new NotFoundException({ code: 'WALLET_NOT_FOUND', message: '钱包不存在或不属于当前用户' });
    }
    return { ok: true };
  }

  private slugify(s: string): string {
    return (
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 40) || 'org'
    );
  }

  /** 事务内挑选空闲 slug 后插入组织（PG 事务中唯一约束冲突会中止整个事务，不可重试） */
  private async createOrgWithUniqueSlug(tx: Prisma.TransactionClient, name: string) {
    const base = this.slugify(name);
    const existing = await tx.organization.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    const taken = new Set(existing.map((o) => o.slug));
    let slug = base;
    for (let i = 1; i <= 50 && taken.has(slug); i++) {
      slug = `${base}-${i}`;
    }
    if (taken.has(slug)) {
      throw new ConflictException({ code: 'SLUG_EXHAUSTED', message: '无法生成唯一组织标识' });
    }
    return tx.organization.create({ data: { name, slug } });
  }
}
