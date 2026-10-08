import { Module } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { AuthModule } from '../auth/auth.module';
import { ProvisioningModule } from '../provisioning/provisioning.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuthModule, ProvisioningModule, AuditModule],
  controllers: [WalletController],
  providers: [WalletService],
})
export class WalletModule {}
