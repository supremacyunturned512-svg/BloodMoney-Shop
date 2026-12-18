export interface User {
  id: number;
  email: string;
  username: string;
  ingame_name: string;
  steam64: string;
  role: number;
  created_at: string;
}

export interface OwnedItem {
  key: string;
  name: string;
  granted_at: string;
}

export interface MeResponse {
  user: User;
  owned_items: string[];
  items?: OwnedItem[];
}

export type ProductCategory = 'ranks' | 'upgrades' | 'vault';

export interface Product {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: ProductCategory;
  price_cents: number;
  requires_key: string | null;
  grants_key: string;
  badge: string | null;
  highlights: string[];
  active: boolean;
  locked: boolean;
}

export interface OrderItem {
  kind: 'product' | 'donation';
  key: string | null;
  name: string;
  price_cents: number;
  grants_key?: string | null;
}

export interface Order {
  code: string;
  is_gift: boolean;
  steam64: string;
  gift_steam64: string;
  items: OrderItem[];
  total_cents: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  delivery_status: string;
  notes: string;
  admin_notes: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  buyer?: { id: number; username: string; email?: string; ingame_name?: string };
}

export interface SupporterEntry {
  username: string;
  amount_cents?: number;
  total_cents?: number;
  orders?: number;
  code?: string;
  date: string;
}

export interface ShopOverview {
  topSupporter: SupporterEntry | null;
  recentSupporters: SupporterEntry[];
  stats: { visitors: number; members: number };
}

export interface Suggestion {
  id: number;
  user_id: number | null;
  username: string;
  type: string;
  text: string;
  status: string;
  created_at: string;
}

export interface GiftCode {
  id: number;
  code: string;
  item_key: string;
  item_name?: string;
  created_by: number | null;
  created_at: string;
  used_by: number | null;
  used_by_username: string;
  used_at: string | null;
}

export interface AdminStats {
  orders: number;
  revenue_cents: number;
  pending: number;
  members: number;
  open_feedback: number;
}

export interface AdminUser extends User {
  owned_count: number;
  orders_count: number;
  spent_cents: number;
}

export interface PublicConfig {
  discordUrl: string;
  serverIp: string;
  serverPort: string;
  launchDate: string;
  status: string;
}

export interface ApiErrorPayload {
  error: string;
  fields?: Record<string, string>;
}
