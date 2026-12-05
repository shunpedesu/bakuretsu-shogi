export interface IapPlugin {
  getProducts(): Promise<{ products: Array<{ productId: string; price: string; title: string }> }>;
  getEntitlements(): Promise<{ products: Array<{ productId: string; expirationDate: number }> }>;
  purchase(options: { productId: string }): Promise<{ status: 'purchased' | 'pending' | 'cancelled' | 'unverified' | 'unknown'; products?: Array<{ productId: string; expirationDate: number }> }>;
  restore(): Promise<{ products: Array<{ productId: string; expirationDate: number }> }>;
}
export declare const Iap: IapPlugin;
