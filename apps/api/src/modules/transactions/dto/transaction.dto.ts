import {
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

const HASH_RE = /^0x[a-fA-F0-9]{64}$/;
const ADDR_RE = /^0x[a-fA-F0-9]{40}$/;
// BigInt 序列化为十进制字符串传输；必须是非负整数
const BIGINT_RE = /^[0-9]+$/;

export class RegisterTransactionDto {
  @IsInt()
  @Min(1)
  chainId!: number;

  @Matches(HASH_RE, { message: '交易哈希格式不正确' })
  hash!: string;

  @Matches(ADDR_RE, { message: '付款地址格式不正确' })
  fromAddress!: string;

  @IsOptional()
  @Matches(ADDR_RE, { message: '收款地址格式不正确' })
  toAddress?: string;

  /** 关联本组织已登记合约（可选） */
  @IsOptional()
  @IsString()
  contractId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  functionName?: string;

  @IsOptional()
  @IsObject()
  args?: unknown;

  /** 转账金额（wei，十进制字符串） */
  @IsOptional()
  @Matches(BIGINT_RE, { message: 'value 必须是非负整数（wei）' })
  value?: string;
}

export class UpdateTransactionStatusDto {
  @IsIn(['CONFIRMED', 'FAILED'])
  status!: 'CONFIRMED' | 'FAILED';

  @IsOptional()
  @Matches(BIGINT_RE, { message: 'gasUsed 必须是非负整数' })
  gasUsed?: string;

  @IsOptional()
  @Matches(BIGINT_RE, { message: 'gasPrice 必须是非负整数' })
  gasPrice?: string;

  @IsOptional()
  @Matches(BIGINT_RE, { message: 'blockNumber 必须是非负整数' })
  blockNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  failureReason?: string;
}
