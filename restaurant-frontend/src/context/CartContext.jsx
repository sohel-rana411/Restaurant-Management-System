import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, isCustomer } = useAuth();
  const [cart, setCart] = useState(null);

  // The cart lives on the server (carts/views.py); this just mirrors it.
  const refresh = useCallback(async () => {
    if (!isCustomer) {
      setCart(null);
      return null;
    }
    const data = await api.cart();
    setCart(data);
    return data;
  }, [isCustomer]);

  useEffect(() => {
    refresh().catch(() => setCart(null));
  }, [refresh, user]);

  const addItem = useCallback(async (foodId, quantity = 1) => {
    setCart(await api.addToCart(foodId, quantity));
  }, []);

  const updateQuantity = useCallback(async (itemId, quantity) => {
    setCart(await api.updateCartItem(itemId, quantity));
  }, []);

  const removeItem = useCallback(
    async (itemId) => {
      await api.removeCartItem(itemId);
      await refresh();
    },
    [refresh]
  );

  const value = {
    cart,
    items: cart?.items ?? [],
    itemCount: cart?.total_items ?? 0,
    total: cart?.total_price ?? 0,
    refresh,
    addItem,
    updateQuantity,
    removeItem,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
