export const matchesJlptLevel = (item: any, selectedLevel: string): boolean => {
  if (selectedLevel === 'ALL') return true;
  const rawLevel = String(item.level || item.jlptLevel || '').toUpperCase();
  return rawLevel.includes(selectedLevel);
};
