import { Injectable } from '@nestjs/common';
import { businessDate } from '../../time/business-calendar';

export abstract class MonthlyChargeClock {
  abstract today(): string;
}

@Injectable()
export class SaoPauloMonthlyChargeClock extends MonthlyChargeClock {
  today(): string {
    return businessDate();
  }
}
