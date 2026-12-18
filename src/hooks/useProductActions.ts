import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { Product } from '../lib/types';

export function useProductActions(products: Product[]) {
  const { user, ownedItems } = useAuth();
  const { addProduct, openCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const ownedSet = useMemo(() => new Set(ownedItems), [ownedItems]);

  const nextPath = () => {
    if (typeof window !== 'undefined') return window.location.pathname + window.location.search;
    return '/shop';
  };

  const propsFor = (product: Product) => {
    const owned = ownedSet.has(product.grants_key);
    const lockedByAdmin = product.locked === true;
    const lockedByKey = !!product.requires_key && !ownedSet.has(product.requires_key);
    const locked = lockedByAdmin || lockedByKey;
    const requiredName = lockedByKey ? product.requires_key : null;
    return {
      product,
      owned,
      locked,
      requiredName,
      signedIn: !!user,
      onRequireLogin: () => navigate(`/login?next=${encodeURIComponent(nextPath())}`),
      onAdd: (item: Product) => {
        const result = addProduct(item);
        if (result === 'added') {
          openCart();
          toast.success(`${item.name} added to your cart.`);
        } else if (result === 'duplicate') {
          toast.info(`${item.name} is already in your cart.`);
          openCart();
        } else {
          toast.error('Your cart is full. Remove an item before adding another.');
        }
      },
    };
  };

  return { propsFor };
}
