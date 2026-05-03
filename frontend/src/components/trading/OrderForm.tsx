'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Send, AlertCircle } from 'lucide-react';

interface OrderFormProps {
  onSubmit?: (order: OrderFormData) => Promise<void>;
  className?: string;
}

export interface OrderFormData {
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  type: 'MARKET' | 'LIMIT' | 'STOP';
  price?: number;
  stopPrice?: number;
}

export function OrderForm({ onSubmit, className }: OrderFormProps) {
  const [formData, setFormData] = useState<OrderFormData>({
    symbol: '',
    side: 'BUY',
    quantity: 1,
    type: 'MARKET',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'quantity' || name === 'price' || name === 'stopPrice'
        ? parseFloat(value) || 0
        : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.symbol) {
      setError('Please enter a symbol');
      return;
    }

    if (formData.quantity <= 0) {
      setError('Quantity must be greater than 0');
      return;
    }

    if (formData.type === 'LIMIT' && !formData.price) {
      setError('Limit price is required for LIMIT orders');
      return;
    }

    if (formData.type === 'STOP' && !formData.stopPrice) {
      setError('Stop price is required for STOP orders');
      return;
    }

    try {
      setIsSubmitting(true);
      if (onSubmit) {
        await onSubmit(formData);
      }
      setFormData({
        symbol: '',
        side: 'BUY',
        quantity: 1,
        type: 'MARKET',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit order');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn('card p-6', className)}>
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Place Order</h3>

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-gap-2 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Symbol */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">Symbol</label>
          <input
            type="text"
            name="symbol"
            value={formData.symbol}
            onChange={handleChange}
            placeholder="e.g., AAPL"
            className="input-base uppercase"
            disabled={isSubmitting}
          />
        </div>

        {/* Side & Type Row */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Side</label>
            <select
              name="side"
              value={formData.side}
              onChange={handleChange}
              className="input-base"
              disabled={isSubmitting}
            >
              <option value="BUY">Buy</option>
              <option value="SELL">Sell</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Type</label>
            <select
              name="type"
              value={formData.type}
              onChange={handleChange}
              className="input-base"
              disabled={isSubmitting}
            >
              <option value="MARKET">Market</option>
              <option value="LIMIT">Limit</option>
              <option value="STOP">Stop</option>
            </select>
          </div>
        </div>

        {/* Quantity */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">Quantity</label>
          <input
            type="number"
            name="quantity"
            value={formData.quantity}
            onChange={handleChange}
            placeholder="1"
            className="input-base"
            min="1"
            step="1"
            disabled={isSubmitting}
          />
        </div>

        {/* Limit Price */}
        {formData.type === 'LIMIT' && (
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Limit Price</label>
            <input
              type="number"
              name="price"
              value={formData.price || ''}
              onChange={handleChange}
              placeholder="0.00"
              className="input-base"
              step="0.01"
              disabled={isSubmitting}
            />
          </div>
        )}

        {/* Stop Price */}
        {formData.type === 'STOP' && (
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Stop Price</label>
            <input
              type="number"
              name="stopPrice"
              value={formData.stopPrice || ''}
              onChange={handleChange}
              placeholder="0.00"
              className="input-base"
              step="0.01"
              disabled={isSubmitting}
            />
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className={cn(
            'w-full button-base mt-6',
            formData.side === 'BUY'
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-red-600 hover:bg-red-700 text-white',
            isSubmitting && 'opacity-50 cursor-not-allowed'
          )}
        >
          <Send className="w-4 h-4 mr-2" />
          {isSubmitting ? 'Submitting...' : `${formData.side} ${formData.quantity} @ ${formData.type}`}
        </button>
      </form>
    </div>
  );
}

export default OrderForm;
