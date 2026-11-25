import { Module } from '@nestjs/common';
import { CashHandoversController } from './cash-handovers.controller';
import { CashHandoversService } from './cash-handovers.service';

@Module({
  controllers: [CashHandoversController],
  providers: [CashHandoversService],
})
export class CashHandoversModule {}
