import type { StoreDto } from './schemas';

export function readStore(): StoreDto {
  const bankBin = process.env.VIETQR_BANK_BIN?.trim();
  const accountNo = process.env.VIETQR_ACCOUNT_NO?.trim();
  const accountName = process.env.VIETQR_ACCOUNT_NAME?.trim();
  return {
    name: process.env.STORE_NAME?.trim() ?? '', address: process.env.STORE_ADDRESS?.trim() ?? '',
    vietQr: bankBin && accountNo && accountName ? { bankBin, accountNo, accountName } : null,
  };
}
