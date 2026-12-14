import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

// Shared "add to cart" behaviour for the home, menu and dish pages.
export default function useAddToCart() {
  const { user, isCustomer } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [addingId, setAddingId] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const add = async (food, quantity = 1) => {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    setError('');
    setAddingId(food.id);
    try {
      await addItem(food.id, quantity);
      setToast(`${food.name} added to your cart`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingId(null);
    }
  };

  return { add, addingId, toast, error, canAdd: !user || isCustomer };
}
