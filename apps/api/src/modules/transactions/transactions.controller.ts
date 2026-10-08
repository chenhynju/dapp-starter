import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Request } from 'express';
import { Prisma, TxStatus } from '@prisma/client';
import { getAddress } from 'viem';
import { PrismaService } from '../../prisma/prisma.service';
import { OrgContextGuard } from '../../common/guards/org-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentOrg, OrgContext } from '../../common/decorators/current-org.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuditService, BusinessType } from '../audit/audit.service';
import { RealtimeEventsService } from '../realtime/realtime-events.service';
import {
  RegisterTransactionDto,
  UpdateTransactionStatusDto,
} from './dto/transaction.dto';

@Controller('transactions')
@UseGuards(OrgContextGuard, PermissionsGuard)
export class TransactionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeEventsService,
  ) {}

  /** 交易列表（分页；可按链 / 状态 / 合约过滤） */
  @Get()
  @RequirePermissions('transaction:list')
  list(
    @CurrentOrg() org: OrgContext,
    @Query('chainId') chainId?: string,
    @Query('status') status?: string,
    @Query('contractId') contractId?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 20));
    const chainIdNum = Number(chainId);
    const statusEnum =
      status === 'SUBMITTED' || status === 'CONFIRMED' || status === 'FAILED'
        ? (status as TxStatus)
        : undefined;

    const where: Prisma.TransactionWhereInput = {
      organizationId: org.organizationId,
      ...(Number.isInteger(chainIdNum) ? { chainId: chainIdNum } : {}),
      ...(statusEnum ? { status: statusEnum } : {}),
      ...(contractId ? { contractId } : {}),
    };

    return this.prisma.withOrg(org.organizationId, async (tx) => {
      const [total, items] = await Promise.all([
        tx.transaction.count({ where }),
        tx.transaction.findMany({
          where,
          include: {
            chain: { select: { chainId: true, name: true, slug: true, currency: true } },
            contract: { select: { id: true, name: true, address: true } },
          },
          orderBy: { submittedAt: 'desc' },
          skip: (p - 1) * ps,
          take: ps,
        }),
      ]);
      return { total, page: p, pageSize: ps, items };
    });
  }

  /** 登记一笔已提交的交易（幂等：同链同 hash 重复登记返回冲突） */
  @Post()
  @RequirePermissions('transaction:manage')
  async register(
    @Body() dto: RegisterTransactionDto,
    @CurrentOrg() org: OrgContext,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    let fromAddress: string;
    let toAddress: string | null = null;
    try {
      fromAddress = getAddress(dto.fromAddress).toLowerCase();
      if (dto.toAddress) toAddress = getAddress(dto.toAddress).toLowerCase();
    } catch {
      throw new BadRequestException({ code: 'ADDRESS_INVALID', message: '地址格式不正确' });
    }

    const created = await this.prisma.withOrg(org.organizationId, async (tx) => {
      const chain = await tx.chain.findUnique({ where: { chainId: dto.chainId } });
      if (!chain) throw new BadRequestException({ code: 'CHAIN_NOT_FOUND', message: '不支持的链' });

      let contractId: string | null = null;
      if (dto.contractId) {
        const contract = await tx.contract.findFirst({
          where: { id: dto.contractId, organizationId: org.organizationId, chainId: dto.chainId },
        });
        if (!contract) {
          throw new BadRequestException({ code: 'CONTRACT_NOT_FOUND', message: '合约不存在或不属于当前组织/链' });
        }
        contractId = contract.id;
      }

      try {
        const transaction = await tx.transaction.create({
          data: {
            organizationId: org.organizationId,
            chainId: dto.chainId,
            contractId,
            hash: dto.hash.toLowerCase(),
            fromAddress,
            toAddress,
            functionName: dto.functionName ?? null,
            args: (dto.args ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            value: dto.value ? BigInt(dto.value) : 0n,
            status: 'SUBMITTED',
            createdById: me.id,
          },
        });
        await this.audit.record(tx, {
          organizationId: org.organizationId,
          actorId: me.id,
          title: '链上交易',
          businessType: BusinessType.INSERT,
          action: 'transaction:manage',
          resourceType: 'Transaction',
          resourceId: transaction.id,
          after: { chainId: dto.chainId, hash: dto.hash, functionName: dto.functionName ?? null },
          traceId: req.traceId,
          ip: req.ip,
          requestMethod: 'POST',
        });
        return transaction;
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          throw new ConflictException({
            code: 'TRANSACTION_EXISTS',
            message: '该链上已登记此交易哈希',
          });
        }
        throw e;
      }
    });

    this.realtime.emitToOrg(org.organizationId, 'onchain:tx:submitted', {
      id: created.id,
      hash: created.hash,
      chainId: created.chainId,
    });
    return created;
  }

  /** 回填交易执行结果（CONFIRMED / FAILED + gas / 区块 / 失败原因） */
  @Patch(':id/status')
  @RequirePermissions('transaction:manage')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateTransactionStatusDto,
    @CurrentOrg() org: OrgContext,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    return this.prisma.withOrg(org.organizationId, async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { id, organizationId: org.organizationId },
      });
      if (!existing) throw new NotFoundException({ code: 'NOT_FOUND', message: '交易不存在' });

      const updated = await tx.transaction.update({
        where: { id },
        data: {
          status: dto.status,
          confirmedAt: new Date(),
          ...(dto.gasUsed !== undefined ? { gasUsed: BigInt(dto.gasUsed) } : {}),
          ...(dto.gasPrice !== undefined ? { gasPrice: BigInt(dto.gasPrice) } : {}),
          ...(dto.blockNumber !== undefined ? { blockNumber: BigInt(dto.blockNumber) } : {}),
          ...(dto.failureReason !== undefined ? { failureReason: dto.failureReason } : {}),
        },
      });

      await this.audit.record(tx, {
        organizationId: org.organizationId,
        actorId: me.id,
        title: '链上交易',
        businessType: BusinessType.STATUS,
        action: 'transaction:manage',
        resourceType: 'Transaction',
        resourceId: id,
        before: { status: existing.status },
        after: { status: updated.status },
        traceId: req.traceId,
        ip: req.ip,
        requestMethod: 'PATCH',
      });
      return updated;
    });
  }
}
