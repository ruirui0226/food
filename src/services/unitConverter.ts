import type {
  PantryItem,
  Recipe,
  RecipeIngredient,
  UnitType,
} from '../types/models';

export interface UnitFamilyValue {
  family: 'mass' | 'volume' | 'count';
  baseAmount: number; // g for mass, ml for volume, direct count otherwise
}

export function normalizeToBaseUnit(amount: number, unit: UnitType): UnitFamilyValue {
  switch (unit) {
    case 'g':
      return {family: 'mass', baseAmount: amount};
    case 'kg':
      return {family: 'mass', baseAmount: amount * 1000};
    case 'ml':
      return {family: 'volume', baseAmount: amount};
    case 'L':
      return {family: 'volume', baseAmount: amount * 1000};
    case '茶匙':
      return {family: 'volume', baseAmount: amount * 5};
    case '汤匙':
    case '勺':
      return {family: 'volume', baseAmount: amount * 15};
    case '杯':
      return {family: 'volume', baseAmount: amount * 240};
    case '个':
    case '片':
    default:
      return {family: 'count', baseAmount: amount};
  }
}

export function convertFromBaseUnit(baseAmount: number, targetUnit: UnitType): number {
  switch (targetUnit) {
    case 'kg':
    case 'L':
      return Number((baseAmount / 1000).toFixed(2));
    case '茶匙':
      return Number((baseAmount / 5).toFixed(1));
    case '汤匙':
    case '勺':
      return Number((baseAmount / 15).toFixed(1));
    case '杯':
      return Number((baseAmount / 240).toFixed(2));
    default:
      return Math.round(baseAmount * 10) / 10;
  }
}

export function getUnitStep(unit: UnitType): number {
  switch (unit) {
    case 'g':
      return 25;
    case 'ml':
      return 50;
    case 'kg':
    case 'L':
      return 0.5;
    default:
      return 1;
  }
}

export function normalizeIngredientName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '');
}

export function findMatchingPantryItem(
  ingredientName: string,
  pantryItems: PantryItem[],
): PantryItem | undefined {
  const target = normalizeIngredientName(ingredientName);
  if (!target) return undefined;

  const exact = pantryItems.find((p) => normalizeIngredientName(p.name) === target);
  if (exact) return exact;

  return pantryItems.find((p) => {
    const pName = normalizeIngredientName(p.name);
    return pName.includes(target) || target.includes(pName);
  });
}

export interface IngredientCheckResult {
  ingredient: RecipeIngredient;
  matchedPantryItem?: PantryItem;
  status: 'sufficient' | 'insufficient' | 'missing';
  missingAmount: number;
  missingUnit: UnitType;
}

export interface RecipePantryComparison {
  recipe: Recipe;
  details: IngredientCheckResult[];
  matchedCount: number;
  totalRequired: number;
  missingItems: IngredientCheckResult[];
  hasAllIngredients: boolean;
  usesExpiringSoonCount: number;
  matchScore: number;
}

export function getDaysUntilExpiry(expiryDate?: string): number | null {
  if (!expiryDate) return null;
  const target = new Date(expiryDate);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function compareRecipeWithPantry(
  recipe: Recipe,
  pantryItems: PantryItem[],
): RecipePantryComparison {
  const details: IngredientCheckResult[] = [];
  let matchedCount = 0;
  let totalRequired = 0;
  let usesExpiringSoonCount = 0;

  for (const ing of recipe.ingredients) {
    if (!ing.isOptional) {
      totalRequired += 1;
    }

    const matched = findMatchingPantryItem(ing.name, pantryItems);
    if (!matched || matched.quantity <= 0) {
      details.push({
        ingredient: ing,
        matchedPantryItem: matched,
        status: 'missing',
        missingAmount: ing.amount,
        missingUnit: ing.unit,
      });
      continue;
    }

    const daysLeft = getDaysUntilExpiry(matched.expiryDate);
    if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 3) {
      usesExpiringSoonCount += 1;
    }

    const reqBase = normalizeToBaseUnit(ing.amount, ing.unit);
    const haveBase = normalizeToBaseUnit(matched.quantity, matched.unit);

    // Same unit family -> precise numeric comparison
    if (
      reqBase.family === haveBase.family &&
      (reqBase.family !== 'count' || ing.unit === matched.unit)
    ) {
      if (haveBase.baseAmount >= reqBase.baseAmount) {
        if (!ing.isOptional) matchedCount += 1;
        details.push({
          ingredient: ing,
          matchedPantryItem: matched,
          status: 'sufficient',
          missingAmount: 0,
          missingUnit: ing.unit,
        });
      } else {
        const diffBase = Math.max(0, reqBase.baseAmount - haveBase.baseAmount);
        details.push({
          ingredient: ing,
          matchedPantryItem: matched,
          status: 'insufficient',
          missingAmount: convertFromBaseUnit(diffBase, ing.unit),
          missingUnit: ing.unit,
        });
      }
    } else {
      // Different incompatible units (e.g. 个 vs g) -> treat as stocked if quantity > 0
      if (!ing.isOptional) matchedCount += 1;
      details.push({
        ingredient: ing,
        matchedPantryItem: matched,
        status: 'sufficient',
        missingAmount: 0,
        missingUnit: ing.unit,
      });
    }
  }

  const missingItems = details.filter(
    (d) => !d.ingredient.isOptional && d.status !== 'sufficient',
  );
  const ratio = totalRequired > 0 ? matchedCount / totalRequired : 1;
  const matchScore = Math.round(ratio * 100) + usesExpiringSoonCount * 12;

  return {
    recipe,
    details,
    matchedCount,
    totalRequired,
    missingItems,
    hasAllIngredients: missingItems.length === 0,
    usesExpiringSoonCount,
    matchScore,
  };
}

export function recommendRecipesFromPantry(
  recipes: Recipe[],
  pantryItems: PantryItem[],
): RecipePantryComparison[] {
  return recipes
    .map((recipe) => compareRecipeWithPantry(recipe, pantryItems))
    .sort((a, b) => b.matchScore - a.matchScore);
}
