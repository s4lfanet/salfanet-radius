import { isInitialInvoice } from '@/server/services/billing/first-period';

/**
 * Bills the balance can settle on auto-renewal. A TOPUP or ADDON (package change)
 * invoice does something only its own payment path does, so it is left unpaid.
 */
export const AUTO_RENEWAL_BILL_TYPES = ['MONTHLY', 'RENEWAL', 'INSTALLATION'] as const;

/**
 * What one auto-renewal takes from the balance: every unpaid bill at its own amount,
 * plus the package price when none of them bills the coming period. A customer is
 * renewed only when the balance covers all of it, so no bill is ever marked paid
 * without its money.
 */
export function autoRenewalCharge(
  bills: Array<{ amount: number; invoiceType: string; createdAt: Date }>,
  user: { createdAt: Date },
  packagePrice: number,
): number {
  const billed = bills.some(
    (bill) => (bill.invoiceType === 'MONTHLY' || bill.invoiceType === 'RENEWAL') && !isInitialInvoice(bill, user),
  );
  return bills.reduce((sum, bill) => sum + bill.amount, billed ? 0 : packagePrice);
}
