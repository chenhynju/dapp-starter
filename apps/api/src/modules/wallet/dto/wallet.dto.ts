import { IsString, Matches, MinLength } from 'class-validator';

/** EVM 地址（EIP-55 或全小写均可，服务端统一归一化） */
export class WalletNonceDto {
  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: '钱包地址格式不正确' })
  address!: string;
}

/** 钱包签名登录：提交完整 SIWE 消息文本与签名（hex） */
export class WalletVerifyDto {
  @IsString()
  @MinLength(1)
  message!: string;

  @Matches(/^0x[a-fA-F0-9]+$/, { message: '签名格式不正确' })
  signature!: string;
}
