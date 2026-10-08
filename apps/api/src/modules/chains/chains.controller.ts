import { Controller, Get, NotFoundException, Param, ParseIntPipe } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * 支持的 EVM 链字典（平台级全局数据，不做组织隔离）。
 * 前端 wagmi 配置与合约/交易表单均从此接口获取链列表。
 */
@Controller('chains')
export class ChainsController {
  constructor(private readonly prisma: PrismaService) {}

  /** 全部启用中的链（测试网排在后） */
  @Get()
  list() {
    return this.prisma.chain.findMany({
      where: { status: 'NORMAL' },
      orderBy: [{ sort: 'asc' }, { chainId: 'asc' }],
    });
  }

  /** 按 EVM chainId 查询单条 */
  @Get(':chainId')
  async byChainId(@Param('chainId', ParseIntPipe) chainId: number) {
    const chain = await this.prisma.chain.findUnique({ where: { chainId } });
    if (!chain) throw new NotFoundException({ code: 'CHAIN_NOT_FOUND', message: '不支持的链' });
    return chain;
  }
}
