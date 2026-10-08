import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateContractDto {
  /** EVM 数值链 ID（1 / 11155111 / 8453 ...），须存在于链字典 */
  @IsInt()
  @Min(1)
  chainId!: number;

  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: '合约地址格式不正确' })
  address!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  /** 合约 ABI（JSON 数组，可选；用于前端编码读/写调用） */
  @IsOptional()
  @IsObject()
  abi?: unknown;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  symbol?: string;

  @IsOptional()
  @IsBoolean()
  watch?: boolean;
}

export class UpdateContractDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsObject()
  abi?: unknown;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  symbol?: string;

  @IsOptional()
  @IsBoolean()
  watch?: boolean;
}
