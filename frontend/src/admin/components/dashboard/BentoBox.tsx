import React from 'react';

export interface BentoBoxProps {
  children: React.ReactNode;
  className?: string;
  colSpan?: string;
  delay?: number;
}

export const BentoBox: React.FC<BentoBoxProps> = React.memo(({
  children,
  className = '',
  colSpan = 'col-span-12'
}) => (
  <div
    className={`${colSpan} min-w-0 w-full relative rounded-2xl sm:rounded-3xl p-[1px] bg-gradient-to-br from-emerald-100/60 via-white/80 to-emerald-50/40 dark:from-emerald-950/40 dark:via-slate-900/60 dark:to-slate-950 border border-emerald-100/70 dark:border-slate-800 shadow-xs hover:shadow-md transition-shadow`}
  >
    <div className={`h-full w-full min-w-0 rounded-[21px] sm:rounded-[23px] bg-white/95 dark:bg-slate-900/90 backdrop-blur-md flex flex-col p-4 sm:p-6 overflow-hidden ${className}`}>
      {children}
    </div>
  </div>
));
