/**
 * 卡牌数据结构
 * 定义游戏中的卡牌、稀有度、类型等
 */

/**
 * 卡牌稀有度
 */
export enum CardRarity {
  /** 普通 - 白色边框 */
  COMMON = 'common',
  /** 稀有 - 蓝色边框 */
  RARE = 'rare',
  /** 史诗 - 紫色边框 */
  EPIC = 'epic',
  /** 传说 - 金色边框 */
  LEGENDARY = 'legendary'
}

/**
 * 卡牌类型
 */
export enum CardType {
  /** 基础耗材卡 */
  CONSUMABLE = 'consumable',
  /** 组合卡（触发套包） */
  COMBO = 'combo',
  /** 特殊动作卡 */
  ACTION = 'action',
  /** 事件卡 */
  EVENT = 'event'
}

/**
 * 卡牌稀有度对应的颜色代码（用于 ASCII 渲染）
 */
export const RARITY_COLORS: Record<CardRarity, string> = {
  [CardRarity.COMMON]: '\x1b[37m',    // 白色
  [CardRarity.RARE]: '\x1b[34m',      // 蓝色
  [CardRarity.EPIC]: '\x1b[35m',     // 紫色
  [CardRarity.LEGENDARY]: '\x1b[33m'  // 金色
};

/**
 * 稀有度权重（抽卡概率）
 */
export const RARITY_WEIGHTS: Record<CardRarity, number> = {
  [CardRarity.COMMON]: 60,
  [CardRarity.RARE]: 25,
  [CardRarity.EPIC]: 12,
  [CardRarity.LEGENDARY]: 3
};

/**
 * 卡牌接口
 */
export interface Card {
  /** 卡牌唯一 ID */
  id: string;
  /** 对应的耗材 ID */
  consumableId: string;
  /** 卡牌名称（耗材名称） */
  name: string;
  /** 卡牌类型 */
  cardType: CardType;
  /** 稀有度 */
  rarity: CardRarity;
  /** 医保分类 */
  insuranceCategory: string;
  /** 单价 */
  unitPrice: number;
  /** 卡牌描述/效果说明 */
  description: string;
  /** 特殊效果描述 */
  effect?: string;
  /** 是否已使用 */
  isUsed: boolean;
  /** 使用目标（如手术类型限制） */
  applicableSurgeries?: string[];
  /** 费用说明 */
  costNote?: string;
}

/**
 * 创建卡牌实例
 */
export function createCard(
  consumableId: string,
  name: string,
  cardType: CardType,
  rarity: CardRarity,
  insuranceCategory: string,
  unitPrice: number,
  description: string,
  options?: {
    effect?: string;
    applicableSurgeries?: string[];
    costNote?: string;
  }
): Card {
  return {
    id: `card_${consumableId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    consumableId,
    name,
    cardType,
    rarity,
    insuranceCategory,
    unitPrice,
    description,
    isUsed: false,
    effect: options?.effect,
    applicableSurgeries: options?.applicableSurgeries,
    costNote: options?.costNote
  };
}

/**
 * 从耗材数据创建卡牌
 */
export function createCardFromConsumable(
  consumable: {
    id: string;
    name: string;
    specification?: string;
    insuranceCategory: string;
    insuranceCategoryName: string;
    unitPrice: number;
    unit: string;
    applicableSurgeries?: string[];
    usageLimit?: string;
    isHighValue: boolean;
  },
  rarity?: CardRarity
): Card {
  // 根据耗材属性确定稀有度
  const cardRarity = rarity ?? determineRarity(consumable);

  const effectParts: string[] = [];
  if (consumable.usageLimit) {
    effectParts.push(`限用: ${consumable.usageLimit}`);
  }
  if (consumable.isHighValue) {
    effectParts.push('高值耗材');
  }
  if (consumable.applicableSurgeries && consumable.applicableSurgeries.length > 0) {
    effectParts.push(`适用: ${consumable.applicableSurgeries.join('/')}`);
  }

  return createCard(
    consumable.id,
    consumable.name,
    CardType.CONSUMABLE,
    cardRarity,
    consumable.insuranceCategoryName,
    consumable.unitPrice,
    `${consumable.name} - ${consumable.specification || ''}`.trim(),
    {
      effect: effectParts.length > 0 ? effectParts.join(' | ') : undefined,
      applicableSurgeries: consumable.applicableSurgeries,
      costNote: `¥${consumable.unitPrice}/${consumable.unit}`
    }
  );
}

/**
 * 根据耗材属性确定稀有度
 */
function determineRarity(consumable: {
  isHighValue: boolean;
  unitPrice: number;
  insuranceCategory: string;
}): CardRarity {
  // 高值耗材或价格超过10000为传说
  if (consumable.isHighValue && consumable.unitPrice >= 10000) {
    return CardRarity.LEGENDARY;
  }
  // 高值耗材为史诗
  if (consumable.isHighValue) {
    return CardRarity.EPIC;
  }
  // 价格超过5000为稀有
  if (consumable.unitPrice >= 5000) {
    return CardRarity.RARE;
  }
  // 普通耗材
  return CardRarity.COMMON;
}

/**
 * 获取稀有度显示符号
 */
export function getRaritySymbol(rarity: CardRarity): string {
  switch (rarity) {
    case CardRarity.COMMON: return '★';
    case CardRarity.RARE: return '★★';
    case CardRarity.EPIC: return '★★★';
    case CardRarity.LEGENDARY: return '★★★★';
  }
}