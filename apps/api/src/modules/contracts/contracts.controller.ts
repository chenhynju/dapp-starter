import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { Prisma } from '@prisma/client';
import { getAddress } from 'viem';
import { PrismaService } from '../../prisma/prisma.service';
import { OrgContextGuard } from '../../common/guards/org-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentOrg, OrgContext } from '../../common/decorators/current-org.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuditService, BusinessType } from '../audit/audit.service';
import { RealtimeEventsService } from '../realtime/realtime-events.service';
import { CreateContractDto, UpdateContractDto } from './dto/contract.dto';

@Controller('contracts')
@UseGuards(OrgContextGuard, PermissionsGuard)
export class ContractsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeEventsService,
  ) {}

  /** 合约列表（可按链过滤），附带交易计数 */
  @Get()
  @RequirePermissions('contract:list')
  list(@CurrentOrg() org: OrgContext, @Query('chainId') chainId?: string) {
    const chainIdNum = chainId ? Number(chainId) : NaN;
    return this.prisma.withOrg(org.organizationId, (tx) =>
      tx.contract.findMany({
        where: {
          organizationId: org.organizationId,
          ...(Number.isInteger(chainIdNum) ? { chainId: chainIdNum } : {}),
        },
        include: {
          chain: true,
          _count: { select: { transactions: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  /** 合约详情 */
  @Get(':id')
  @RequirePermissions('contract:list')
  detail(@Param('id') id: string, @CurrentOrg() org: OrgContext) {
    return this.prisma.withOrg(org.organizationId, async (tx) => {
      const contract = await tx.contract.findFirst({
        where: { id, organizationId: org.organizationId },
        include: { chain: true },
      });
      if (!contract) throw new NotFoundException({ code: 'NOT_FOUND', message: '合约不存在' });
      return contract;
    });
  }

  /** 登记合约 */
  @Post()
  @RequirePermissions('contract:manage')
  async create(
    @Body() dto: CreateContractDto,
    @CurrentOrg() org: OrgContext,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    let address: string;
    try {
      address = getAddress(dto.address).toLowerCase();
    } catch {
      throw new BadRequestException({ code: 'ADDRESS_INVALID', message: '合约地址格式不正确' });
    }

    const created = await this.prisma.withOrg(org.organizationId, async (tx) => {
      const chain = await tx.chain.findUnique({ where: { chainId: dto.chainId } });
      if (!chain) throw new BadRequestException({ code: 'CHAIN_NOT_FOUND', message: '不支持的链' });

      try {
        const contract = await tx.contract.create({
          data: {
            organizationId: org.organizationId,
            chainId: dto.chainId,
            address,
            name: dto.name,
            abi: (dto.abi ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            symbol: dto.symbol ?? null,
            watch: dto.watch ?? true,
            createdById: me.id,
          },
        });
        await this.audit.record(tx, {
          organizationId: org.organizationId,
          actorId: me.id,
          title: '合约管理',
          businessType: BusinessType.INSERT,
          action: 'contract:manage',
          resourceType: 'Contract',
          resourceId: contract.id,
          after: { chainId: dto.chainId, address, name: dto.name },
          traceId: req.traceId,
          ip: req.ip,
          requestMethod: 'POST',
        });
        return contract;
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          throw new ConflictException({
            code: 'CONTRACT_EXISTS',
            message: '该链上已登记此合约地址',
          });
        }
        throw e;
      }
    });

    this.realtime.emitToOrg(org.organizationId, 'onchain:contract:created', { id: created.id });
    return created;
  }

  /** 更新合约元信息（名称 / ABI / 符号 / 关注标记） */
  @Patch(':id')
  @RequirePermissions('contract:manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateContractDto,
    @CurrentOrg() org: OrgContext,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    return this.prisma.withOrg(org.organizationId, async (tx) => {
      const existing = await tx.contract.findFirst({
        where: { id, organizationId: org.organizationId },
      });
      if (!existing) throw new NotFoundException({ code: 'NOT_FOUND', message: '合约不存在' });

      const updated = await tx.contract.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.abi !== undefined ? { abi: dto.abi as Prisma.InputJsonValue } : {}),
          ...(dto.symbol !== undefined ? { symbol: dto.symbol } : {}),
          ...(dto.watch !== undefined ? { watch: dto.watch } : {}),
        },
      });
      await this.audit.record(tx, {
        organizationId: org.organizationId,
        actorId: me.id,
        title: '合约管理',
        businessType: BusinessType.UPDATE,
        action: 'contract:manage',
        resourceType: 'Contract',
        resourceId: id,
        before: { name: existing.name, watch: existing.watch },
        after: { name: updated.name, watch: updated.watch },
        traceId: req.traceId,
        ip: req.ip,
        requestMethod: 'PATCH',
      });
      return updated;
    });
  }

  /** 删除合约（关联交易保留，contractId 置空由级联策略处理） */
  @Delete(':id')
  @RequirePermissions('contract:manage')
  remove(
    @Param('id') id: string,
    @CurrentOrg() org: OrgContext,
    @CurrentUser() me: { id: string },
    @Req() req: Request,
  ) {
    return this.prisma.withOrg(org.organizationId, async (tx) => {
      const existing = await tx.contract.findFirst({
        where: { id, organizationId: org.organizationId },
      });
      if (!existing) throw new NotFoundException({ code: 'NOT_FOUND', message: '合约不存在' });

      await tx.contract.delete({ where: { id } });
      await this.audit.record(tx, {
        organizationId: org.organizationId,
        actorId: me.id,
        title: '合约管理',
        businessType: BusinessType.DELETE,
        action: 'contract:manage',
        resourceType: 'Contract',
        resourceId: id,
        before: { chainId: existing.chainId, address: existing.address },
        traceId: req.traceId,
        ip: req.ip,
        requestMethod: 'DELETE',
      });
      return { ok: true };
    });
  }
}
