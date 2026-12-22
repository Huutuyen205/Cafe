export type StoreDto = {
  name: string; address: string;
  vietQr: { bankBin: string; accountNo: string; accountName: string } | null;
};
