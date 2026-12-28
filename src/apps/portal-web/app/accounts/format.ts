const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });
const units = new Intl.NumberFormat("en-CA", { minimumFractionDigits: 4 });

export const formatMoney = (value: number) => money.format(value);
export const formatUnits = (value: number) => units.format(value);
export const formatPercent = (value: number) => `${value.toFixed(2)}%`;

// 527390186 -> 5273 9018 6
export const formatNep = (nep: string) => nep.replace(/^(\d{4})(\d{4})(\d)$/, "$1 $2 $3");
