import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Product } from '../lib/types';

export interface CartLine {
  lineId: string;
  kind: 'product' | 'donation';
  productKey: string | null;
  name: string;
  price_cents: number;
  amount_cents?: number;
}

const STORAGE_KEY = 'bmrp_cart_v1';
const MAX_LINES = 20;

interface CartContextValue {
  lines: CartLine[];
  count: number;
  totalCents: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addProduct: (product: Product) => 'added' | 'duplicate' | 'full';
  addDonation: (amountCents: number) => 'added' | 'full';
  removeLine: (lineId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function loadCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartLine =>
          item &&
          typeof item === 'object' &&
          typeof item.lineId === 'string' &&
          (item.kind === 'product' || item.kind === 'donation') &&
          typeof item.name === 'string' &&
          typeof item.price_cents === 'number' &&
          item.price_cents > 0,
      )
      .slice(0, MAX_LINES);
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => loadCart());
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Storage can be full or blocked; the cart still works for this session.
    }
  }, [lines]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addProduct = useCallback((product: Product): 'added' | 'duplicate' | 'full' => {
    let result: 'added' | 'duplicate' | 'full' = 'added';
    setLines((prev) => {
      if (prev.some((l) => l.kind === 'product' && l.productKey === product.id)) {
        result = 'duplicate';
        return prev;
      }
      if (prev.length >= MAX_LINES) {
        result = 'full';
        return prev;
      }
      return [
        ...prev,
        {
          lineId: `p_${product.id}_${Date.now().toString(36)}`,
          kind: 'product',
          productKey: product.id,
          name: product.name,
          price_cents: product.price_cents,
        },
      ];
    });
    return result;
  }, []);

  const addDonation = useCallback((amountCents: number): 'added' | 'full' => {
    let result: 'added' | 'full' = 'added';
    setLines((prev) => {
      if (prev.length >= MAX_LINES) {
        result = 'full';
        return prev;
      }
      return [
        ...prev,
        {
          lineId: `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'donation',
          productKey: null,
          name: 'Donation',
          price_cents: amountCents,
          amount_cents: amountCents,
        },
      ];
    });
    return result;
  }, []);

  const removeLine = useCallback((lineId: string) => {
    setLines((prev) => prev.filter((l) => l.lineId !== lineId));
  }, []);

  const clearCart = useCallback(() => setLines([]), []);

  const totalCents = useMemo(() => lines.reduce((sum, l) => sum + l.price_cents, 0), [lines]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      count: lines.length,
      totalCents,
      isOpen,
      openCart,
      closeCart,
      addProduct,
      addDonation,
      removeLine,
      clearCart,
    }),
    [lines, totalCents, isOpen, openCart, closeCart, addProduct, addDonation, removeLine, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within a CartProvider');
  return ctx;
}
