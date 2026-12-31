import React from 'react';
import { MapPin, CreditCard, ClipboardCheck, Check, Store } from 'lucide-react';
import type { DeliveryMethod } from '../../types/index.ts';
import { CheckoutStepNumber } from './types.ts';

interface CheckoutProgressProps {
  currentStep: CheckoutStepNumber;
  maxReachedStep: CheckoutStepNumber;
  deliveryMethod?: DeliveryMethod;
  onSelectStep: (step: CheckoutStepNumber) => void;
}

export const CheckoutProgress: React.FC<CheckoutProgressProps> = ({
  currentStep,
  maxReachedStep,
  deliveryMethod = 'delivery',
  onSelectStep
}) => {
  const isPickup = deliveryMethod === 'pickup';
  const STEPS: Array<{
    step: CheckoutStepNumber;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { step: 1, shortLabel: isPickup ? 'Pickup Info' : 'Delivery', icon: isPickup ? Store : MapPin },
    { step: 2, shortLabel: 'Payment', icon: CreditCard },
    { step: 3, shortLabel: 'Summary', icon: ClipboardCheck }
  ];

  return (
    <div className="px-3.5 sm:px-6 py-3 bg-white border-b border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <span className="text-[12px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {isPickup ? '3-Step Checkout · Shop Pickup (Free)' : '3-Step Checkout · Flexible Delivery'}
        </span>
        <span className="text-[12px] sm:text-[11px] font-mono font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-md shrink-0">
          RWF (FRW)
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const isActive = currentStep === s.step;
          const isCompleted = currentStep > s.step;
          const isClickable = s.step <= maxReachedStep || s.step < currentStep;

          return (
            <button
              key={s.step}
              type="button"
              disabled={!isClickable && !isActive}
              onClick={() => isClickable && onSelectStep(s.step)}
              className={`flex flex-col sm:flex-row items-center sm:items-center justify-center sm:justify-start gap-1 sm:gap-2 p-2 rounded-xl border text-center sm:text-left transition-all min-w-0 ${
                isActive
                  ? 'border-red-500 bg-red-50 text-red-900 shadow-2xs'
                  : isCompleted
                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-50 cursor-pointer'
                  : isClickable
                  ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 cursor-pointer'
                  : 'border-slate-200 bg-slate-50/60 text-slate-400 cursor-not-allowed'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[11px] font-extrabold ${
                  isActive
                    ? 'bg-red-600 text-white'
                    : isCompleted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isCompleted ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
              </div>
              <div className="min-w-0 w-full">
                <div className="text-[10px] font-extrabold uppercase tracking-tight leading-none">
                  Step {s.step}
                </div>
                <div className="text-[12px] sm:text-[11px] font-bold truncate mt-0.5">{s.shortLabel}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
