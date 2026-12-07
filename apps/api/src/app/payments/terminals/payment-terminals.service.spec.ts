import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';

import { SecretCipher } from '../../common/crypto/secret-cipher';
import type { PrismaService } from '../../prisma/prisma.service';
import { AgroprombankQrConfig } from '../agroprombank-qr/agroprombank-qr.config';
import { AgroprombankWebConfig } from '../agroprombank-web/agroprombank-web.config';
import { AgroprombankConfig } from '../agroprombank/agroprombank.config';
import { PaymentTerminalsService } from './payment-terminals.service';

/**
 * Owner, 2026-12-07: a brand without an online payment at a terminal of its
 * own does not sell — where the deployment takes payments online at all.
 * The database side of the terminals is `payment-terminals.db.spec.ts`.
 */
describe('PaymentTerminalsService — which stores sell', () => {
  /** Active terminal rows, newest first, as the query returns them. */
  const rows = [
    { brandId: 'qr-brand', cardMerchantId: null, webMerchantLogin: null, qrTerminalId: 'QRT000000000000009' },
    { brandId: 'card-brand', cardMerchantId: 'M-1', webMerchantLogin: null, qrTerminalId: null },
  ];

  function build(env: Record<string, string>) {
    const config = new ConfigService({ POS_CREDENTIALS_KEY: randomBytes(32).toString('hex'), ...env });
    const prisma = { paymentTerminal: { findMany: jest.fn().mockResolvedValue(rows) } };
    return new PaymentTerminalsService(
      prisma as unknown as PrismaService,
      new SecretCipher(config),
      new AgroprombankConfig(config),
      new AgroprombankWebConfig(config),
      new AgroprombankQrConfig(config),
    );
  }

  const stores = [
    { id: 'qr-rup', brandId: 'qr-brand', currency: 'RUP' },
    { id: 'qr-usd', brandId: 'qr-brand', currency: 'USD' },
    { id: 'card', brandId: 'card-brand', currency: 'MDL' },
    { id: 'bare', brandId: 'no-terminal', currency: 'RUP' },
  ];

  it('with the bank switched on, only a store its brand can be paid at online sells', async () => {
    const terminals = build({ AGROPROMBANK_ENABLED: 'true' });
    expect(terminals.takesOnlinePayment).toBe(true);

    const online = await terminals.onlinePaymentByStore(stores);

    expect(Object.fromEntries(online)).toEqual({
      'qr-rup': { card: false, qr: true },
      // QR is roubles of Transnistria only.
      'qr-usd': { card: false, qr: false },
      card: { card: true, qr: false },
      bare: { card: false, qr: false },
    });
    expect(stores.filter((s) => terminals.sells(online.get(s.id)!)).map((s) => s.id)).toEqual(['qr-rup', 'card']);
    await expect(terminals.storeSells(stores[3]!)).resolves.toBe(false);
    await expect(terminals.storeSells(stores[0]!)).resolves.toBe(true);
  });

  it('without any online payment set up (local, CI), every store sells and is paid at the store', async () => {
    // The QR switch is on by default; with nothing set up it takes no payment.
    const terminals = build({});
    expect(terminals.takesOnlinePayment).toBe(false);

    expect(terminals.sells({ card: false, qr: false })).toBe(true);
    await expect(terminals.storeSells(stores[3]!)).resolves.toBe(true);
  });
});
