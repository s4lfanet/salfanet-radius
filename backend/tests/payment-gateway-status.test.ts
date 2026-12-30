import { describe, it, expect } from 'vitest';
import { fetchPaidStatus, tripayBaseAmount } from '../src/server/services/payment/gateway-status';

const reply = (body: unknown) => async () => ({ ok: true, json: async () => body });
const config = {
  midtransServerKey: 'server-key-contoh', midtransEnvironment: 'sandbox',
  tripayApiKey: 'api-key-contoh', xenditApiKey: 'secret-contoh',
  duitkuMerchantCode: 'D0001', duitkuApiKey: 'api-key-contoh',
};

describe('tripayBaseAmount', () => {
  it('mengeluarkan biaya yang ditanggung pelanggan', () => {
    expect(tripayBaseAmount(154250, 4250)).toBe(150000);
    expect(tripayBaseAmount('150000', 0)).toBe(150000);
    expect(tripayBaseAmount(undefined, 0)).toBeUndefined();
  });
});

describe('fetchPaidStatus', () => {
  it('tripay: hanya PAID dengan merchant_ref yang cocok', async () => {
    const order = { gateway: 'tripay', orderId: 'INV-1', transactionId: 'T1' };
    const data = { status: 'PAID', merchant_ref: 'INV-1', amount: 154250, fee_customer: 4250 };
    expect((await fetchPaidStatus(order, config, reply({ success: true, data })))?.amount).toBe(150000);
    expect(await fetchPaidStatus(order, config, reply({ success: true, data: { ...data, status: 'UNPAID' } }))).toBeNull();
    expect(await fetchPaidStatus(order, config, reply({ success: true, data: { ...data, merchant_ref: 'INV-2' } }))).toBeNull();
    expect(await fetchPaidStatus({ ...order, transactionId: null }, config, reply({ success: true, data }))).toBeNull();
  });

  it('midtrans, duitku, xendit', async () => {
    expect((await fetchPaidStatus({ gateway: 'midtrans', orderId: 'A' }, config,
      reply({ order_id: 'A', transaction_status: 'settlement', gross_amount: '10000.00' })))?.amount).toBe(10000);
    expect(await fetchPaidStatus({ gateway: 'midtrans', orderId: 'A' }, config,
      reply({ order_id: 'A', transaction_status: 'capture', fraud_status: 'challenge' }))).toBeNull();
    expect((await fetchPaidStatus({ gateway: 'duitku', orderId: 'A' }, config,
      reply({ merchantOrderId: 'A', statusCode: '00', amount: '20000', reference: 'R' })))?.amount).toBe(20000);
    expect(await fetchPaidStatus({ gateway: 'duitku', orderId: 'A' }, config,
      reply({ merchantOrderId: 'A', statusCode: '01' }))).toBeNull();
    expect((await fetchPaidStatus({ gateway: 'xendit', orderId: 'A', transactionId: 'ps-1' }, config,
      reply({ reference_id: 'A', status: 'COMPLETED', amount: 30000 })))?.amount).toBe(30000);
  });
});
