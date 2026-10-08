import { Body, Controller, Post, Delete, Param, Req } from '@nestjs/common';
import { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { WalletService } from './wallet.service';
import { WalletNonceDto, WalletVerifyDto } from './dto/wallet.dto';

@Controller('auth/wallet')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  /** 第一步：获取 SIWE 挑战 nonce */
  @Public()
  @Post('nonce')
  nonce(@Body() dto: WalletNonceDto) {
    return this.wallet.issueNonce(dto);
  }

  /** 第二步：提交 SIWE 消息 + 签名，验签后签发 JWT */
  @Public()
  @Post('verify')
  verify(@Body() dto: WalletVerifyDto, @Req() req: Request) {
    return this.wallet.verify(dto, { traceId: req.traceId, ip: req.ip || '' });
  }

  /** 已登录用户：签名挑战后把钱包绑定到当前账号 */
  @Post('bind')
  bind(@CurrentUser() me: { id: string }, @Body() dto: WalletVerifyDto) {
    return this.wallet.bind(me.id, dto);
  }

  /** 解绑当前用户名下钱包 */
  @Delete(':id')
  unbind(@CurrentUser() me: { id: string }, @Param('id') id: string) {
    return this.wallet.unbind(me.id, id);
  }
}
