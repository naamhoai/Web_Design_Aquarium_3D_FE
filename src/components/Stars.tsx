import React from 'react';
import { Star } from 'lucide-react';

export const Stars: React.FC<{ value: number }> = ({ value }) => (
  <span role="img" aria-label={`${value} trên 5 sao`} style={{ display: 'inline-flex', gap: '2px' }}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={12} fill={i <= Math.round(value) ? '#f59e0b' : 'none'} color="#f59e0b" />)}
  </span>
);
