import { Observable } from 'rxjs';

export interface DashboardStats {
  products: number;
  categories: number;
  customers: number;
  orders: number;
  revenue: number;
  lowStockVariants: number;
}

export abstract class DashboardRepository {
  abstract getStats(): Observable<DashboardStats>;
}
