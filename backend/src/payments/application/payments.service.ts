import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, QueryFailedError } from 'typeorm';
import {
  MonthlyChargeNotFoundException,
  MonthlyChargeStateConflictException,
} from '../../monthly-charges/domain/monthly-charge.errors';
import {
  MonthlyChargePaymentWriter,
  type PaymentChargeSnapshot,
} from '../../monthly-charges/application/monthly-charge-payment-writer';
import type { components } from '../../openapi/generated/schema';
import { ReceiptWriter } from '../../receipts/application/receipt-writer';
import { isCalendarDate } from '../../time/business-calendar';
import { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import { PaymentValidationException } from '../domain/payment.errors';
import { PaymentEntity } from '../infrastructure/payment.entity';

type PaymentInput = components['schemas']['PaymentInput'];
type PaymentConfirmation = components['schemas']['PaymentConfirmation'];

@Injectable()
export class PaymentsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly charges: MonthlyChargePaymentWriter,
    private readonly receipts: ReceiptWriter,
    private readonly clock: MonthlyChargeClock,
  ) {}

  async confirm(id: string, input: PaymentInput): Promise<PaymentConfirmation> {
    this.validate(input);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const charge = await this.charges.lockOpen(manager, id);
        if (charge === 'missing') throw new MonthlyChargeNotFoundException();
        if (charge === 'conflict') {
          throw new MonthlyChargeStateConflictException();
        }
        const payment = await manager.getRepository(PaymentEntity).save({
          monthlyChargeId: charge.id,
          paidOn: input.paidOn,
          amount: charge.totalAmount,
        });
        await this.charges.markPaid(manager, charge.id);
        const receipt = await this.receipts.create(manager, {
          paymentId: payment.id,
          childName: charge.childName,
          guardianName: charge.guardianName,
          referenceMonth: charge.referenceMonth,
          effectiveSessions: charge.effectiveSessions,
          serviceDescription: charge.serviceDescription,
          amount: charge.totalAmount,
          paidOn: input.paidOn,
          createdAt: payment.createdAt,
        });
        const paymentContract: components['schemas']['Payment'] = {
          id: payment.id,
          paidOn: payment.paidOn,
          amount: { amount: payment.amount, currency: 'BRL' },
          createdAt: payment.createdAt.toISOString(),
        };
        return {
          monthlyCharge: this.paidCharge(
            charge,
            input.paidOn,
            paymentContract,
            receipt.receipt,
          ),
          payment: paymentContract,
          receipt: receipt.receipt,
        };
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new MonthlyChargeStateConflictException();
      }
      throw error;
    }
  }

  private validate(input: PaymentInput): void {
    if (!isCalendarDate(input.paidOn) || input.paidOn > this.clock.today()) {
      throw new PaymentValidationException(
        'paidOn',
        'Payment date must be a valid date that is not in the future.',
      );
    }
    if (input.irreversibleConfirmation !== true) {
      throw new PaymentValidationException(
        'irreversibleConfirmation',
        'Irreversible payment confirmation is required.',
      );
    }
  }

  private paidCharge(
    charge: PaymentChargeSnapshot,
    paidOn: string,
    payment: components['schemas']['Payment'],
    receipt: components['schemas']['Receipt'],
  ): components['schemas']['MonthlyCharge'] {
    return {
      id: charge.id,
      childId: charge.childId,
      childName: charge.childName,
      referenceMonth: charge.referenceMonth,
      totalAmount: { amount: charge.totalAmount, currency: 'BRL' },
      dueDate: charge.dueDate,
      status: 'PAID',
      overdue: false,
      paidOn,
      servicePlanId: charge.servicePlanId,
      serviceDescription: charge.serviceDescription,
      plannedSessions: charge.plannedSessions,
      effectiveSessions: charge.effectiveSessions,
      payment,
      receipt: {
        id: receipt.id,
        receiptNumber: receipt.receiptNumber,
      },
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === '23505'
    );
  }
}
