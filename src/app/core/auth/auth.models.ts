export interface DeliveryUser {
  id: string;
  fullName: string;
  phone: string;
  city?: string;
  vehicleType?: string;
  status: string;
  totalDeliveries?: number;
  totalFeesEarned?: number;
  role: 'DELIVERY';
  kind: 'delivery';
}

export interface AuthResponse {
  accessToken: string;
  user: DeliveryUser;
}
