export type PaymentRequest = {
  amountCents: number;
  reference: string;
  token: string;
  idempotencyKey: string; // la même pour toutes les tentatives d'un même paiement
};

export type PaymentResult = {
  id: string;
};

export interface PaymentGateway {
  // implementation du debit. si !sucess lancer une htpperror
  //   402 PAYMENT_DECLINED
  //   502 PAYMENT_PROVIDER_ERROR
  //   504 PAYMENT_PROVIDER_TIMEOUT
  charge(request: PaymentRequest): Promise<PaymentResult>;
}
