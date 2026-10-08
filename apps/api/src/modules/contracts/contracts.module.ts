import { Module } from '@nestjs/common';
import { ContractsController } from './contracts.controller';
import { AuditModule } from '../audit/audit.module';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [AuditModule, RealtimeModule],
  controllers: [ContractsController],
})
export class ContractsModule {}
