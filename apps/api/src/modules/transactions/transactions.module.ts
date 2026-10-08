import { Module } from '@nestjs/common';
import { TransactionsController } from './transactions.controller';
import { AuditModule } from '../audit/audit.module';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [AuditModule, RealtimeModule],
  controllers: [TransactionsController],
})
export class TransactionsModule {}
