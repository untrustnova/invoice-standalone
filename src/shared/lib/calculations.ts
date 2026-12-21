export function calculateSubtotal(items: { quantity: number; unitPrice: number }[]): number {
  return items.reduce((sum, item) => sum + (item.quantity ?? 0) * (item.unitPrice ?? 0), 0);
}

export function calculateDiscountAmount(subtotal: number, discount: number, discountType: "percent" | "fixed"): number {
  if (discountType === "percent") {
    return (subtotal * (discount ?? 0)) / 100;
  }
  return discount ?? 0;
}

export function calculateTaxAmount(subtotal: number, discountAmount: number, taxRate: number): number {
  return (subtotal - discountAmount) * ((taxRate ?? 0) / 100);
}

export function calculateTotal(subtotal: number, discountAmount: number, taxAmount: number): number {
  return subtotal - discountAmount + taxAmount;
}

export function calculateNetProfit(projectValue: number, operationalCosts: number): number {
  return projectValue - operationalCosts;
}

export function calculateStudioShare(netProfit: number, studioPercentage: number): number {
  return netProfit * (studioPercentage / 100);
}

export function calculateTeamShare(netProfit: number, teamPercentage: number): number {
  return netProfit * (teamPercentage / 100);
}

export function calculateIndividualShare(teamShare: number): number {
  return teamShare / 5;
}
