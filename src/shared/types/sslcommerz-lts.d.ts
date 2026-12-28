declare module "sslcommerz-lts" {
  export interface SSLCommerzInitResponse {
    status?: string;
    GatewayPageURL?: string;
    failedreason?: string;
    sessionkey?: string;
  }

  export default class SSLCommerzPayment {
    constructor(storeId: string, storePassword: string, live?: boolean);
    init(data: Record<string, unknown>): Promise<SSLCommerzInitResponse | Error>;
  }
}
