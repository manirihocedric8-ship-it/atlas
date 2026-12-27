import React from 'react';
import { MapPin, CreditCard, ClipboardCheck, Check } from 'lucide-react';
import { CheckoutStepNumber } from './types.ts';

interface CheckoutProgressProps {
  currentStep: CheckoutStepNumber;
  maxReachedStep: CheckoutStepNumber;
  onSelectStep: (step: CheckoutStepNumber) => void;
}

const STEPS: Array<{
  step: CheckoutStepNumber;
  shortLabel: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { step: 1, shortLabel: 'Address', title: '1. Shipping Address', icon: MapPin },
  { step: 2, shortLabel: 'Payment', title: '2. Payment Method', icon: CreditCard },
  { step: 3, shortLabel: 'Summary', title: '3. Order Summary', icon: ClipboardCheck }
];

export const CheckoutProgress: React.FC<CheckoutProgressProps> = ({
  currentStep,
  maxReachedStep,
  onSelectStep
}) => {
  return (
    <div className="px-3.5 sm:px-6 py-3 bg-white border-b border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <span className="text-[12px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
          3-Step Checkout · Kigali Delivery
        </span>
        <span className="text-[12px] sm:text-[11px] font-mono font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md shrink-0">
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
                  ? 'border-orange-500 bg-orange-50 text-orange-900 shadow-2xs'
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
                    ? 'bg-orange-600 text-white'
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
