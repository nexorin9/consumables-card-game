/**
 * CLI 主游戏循环 UI
 * 实现游戏主界面、TUI 交互、主菜单、游戏主循环
 */

import inquirer from 'inquirer';
import chalk from 'chalk';
import { Card, CardRarity, CardType } from '../game/card.js';
import { CardHand } from '../game/card-hand.js';
import type { PatientContext } from '../types/patient.js';
import type { ValidationResult } from '../types/consumable.js';
import type { PackageRule } from '../types/consumable.js';
import { RuleEngine } from '../engine/rule-engine.js';
import { TurnManager, TurnResult, GameResult } from '../game/turn-manager.js';
import { Player } from '../game/player.js';
import { CardRenderer } from './card-renderer.js';
import {
  TUTORIAL_LEVELS,
  getTutorialLevel,
  checkTutorialAnswer,
  type TutorialLevelConfig
} from '../game/tutorial-levels.js';
import { explanationGenerator } from '../llm/explanation-generator.js';
import { Leaderboard, type LeaderboardEntry } from '../game/leaderboard.js';
import { difficultySelector, DifficultySelector } from '../game/difficulty-selector.js';
import type { GameConfig } from '../types/game-config.js';
import { LevelManager, createLevelManager, type LevelConfig, type LevelResult, type LevelPatientContext } from '../game/level-manager.js';
import { WeComRobotPusher, weComPusher } from '../integrations/wecom-robot.js';
import { StatsPanel } from './stats-panel.js';
import { getGameStats, type GameRecord } from '../game/game-stats.js';

export enum GameMode {
  MAIN_MENU = 'main_menu',
  TUTORIAL = 'tutorial',
  PLAY = 'play',
  VIEW_STATS = 'view_stats',
  EXIT = 'exit'
}

// Type for raw JSON data
interface RawConsumable {
  id: string;
  name: string;
  specification?: string;
  insuranceCategory: string;
  insuranceCategoryName: string;
  unitPrice: number;
  unit: string;
  usageLimit?: string;
  applicableSurgeries?: string[];
  applicableDepartments?: string[];
  isHighValue: boolean;
  remark?: string;
}

interface RawPatient {
  patientId: string;
  diagnosisCode: string;
  diagnosisName: string;
  surgeryType?: string;
  department: string;
  age: number;
  gender: '男' | '女' | string;
  insuranceType: string;
  allergyHistory?: string[];
  pastHistory?: string[];
  specialNote?: string;
  currentMedications?: string[];
}

interface PackageRulesJson {
  allowedCombinations: PackageRule[];
  mutualExclusions: Array<{
    id: string;
    groupName: string;
    description: string;
    consumableIds: string[];
    reason: string;
    isExclusive: boolean;
    applicableContext?: string;
  }>;
  dosageLimits: Array<{
    id: string;
    consumableId: string;
    consumableName: string;
    maxSingleDose: number;
    unit: string;
    maxDailyDose: number;
    reason: string;
    applicablePatientType?: string;
  }>;
  insuranceIndications: Array<{
    diagnosisCode: string;
    diagnosisName: string;
    allowedConsumableIds: string[];
    restriction?: string;
  }>;
}

const RULE_ENGINE_CONFIG = {
  allowedCombinations: [
    {
      id: 'AC001',
      name: 'PCI介入手术套包',
      description: '经皮冠状动脉介入治疗标准耗材组合',
      allowedConsumableIds: ['C001', 'C015', 'C017'],
      applicableSurgery: 'PCI',
      applicableDepartment: '心内科',
      minQuantity: 2,
      maxQuantity: 5,
      priority: 10
    },
    {
      id: 'AC002',
      name: '髋关节置换套包',
      description: '髋关节假体及配套器械组合',
      allowedConsumableIds: ['C005', 'C004', 'C024', 'C008'],
      applicableSurgery: '髋关节置换术',
      applicableDepartment: '骨科',
      minQuantity: 3,
      maxQuantity: 8,
      priority: 9
    },
    {
      id: 'AC003',
      name: '膝关节置换套包',
      description: '膝关节假体及配套器械组合',
      allowedConsumableIds: ['C006', 'C004', 'C024', 'C008'],
      applicableSurgery: '膝关节置换术',
      applicableDepartment: '骨科',
      minQuantity: 3,
      maxQuantity: 8,
      priority: 9
    },
    {
      id: 'AC004',
      name: '全身麻醉套包',
      description: '全身麻醉所需耗材标准组合',
      allowedConsumableIds: ['C012', 'C027', 'C011', 'C007', 'C008'],
      applicableSurgery: '全身麻醉',
      applicableDepartment: '麻醉科',
      minQuantity: 3,
      maxQuantity: 10,
      priority: 8
    },
    {
      id: 'AC005',
      name: '血液透析套包',
      description: '血液透析标准耗材组合',
      allowedConsumableIds: ['C009', 'C018', 'C007', 'C008'],
      applicableSurgery: '血液透析',
      applicableDepartment: '肾内科',
      minQuantity: 2,
      maxQuantity: 6,
      priority: 8
    }
  ] as PackageRule[],
  mutualExclusions: [
    { id: 'ME001', groupName: '支架互斥', description: '同一患者不能同时使用普通支架和药物洗脱支架', consumableIds: ['C001', 'C002'], reason: '同类产品不可重复使用', isExclusive: true, applicableContext: '同一手术/同一患者' },
    { id: 'ME002', groupName: '关节假体互斥', description: '髋关节和膝关节假体不可混用', consumableIds: ['C005', 'C006'], reason: '两类假体适用于不同关节', isExclusive: true, applicableContext: '同一患者' },
    { id: 'ME003', groupName: '透析器互斥', description: '血液透析器和血液滤过器不可同时使用', consumableIds: ['C009', 'C010'], reason: '两种治疗模式互斥', isExclusive: true, applicableContext: '同一患者同一时间段' },
    { id: 'ME004', groupName: '麻醉穿刺包互斥', description: '全身麻醉和椎管内麻醉不可共用穿刺包', consumableIds: ['C027', 'C012'], reason: '麻醉方式不同', isExclusive: true, applicableContext: '同一台手术' },
    { id: 'ME005', groupName: '心脏补片互斥', description: '心脏外科手术中补片与止血纱布互斥', consumableIds: ['C025', 'C021'], reason: '心外科手术中补片为首选止血材料', isExclusive: true, applicableContext: '心脏外科手术' }
  ],
  dosageLimits: [
    { id: 'DL001', consumableId: 'C007', consumableName: '一次性使用输液器', maxSingleDose: 5, unit: '支', maxDailyDose: 20, reason: '单次输液不超过5组', applicablePatientType: '成人' },
    { id: 'DL002', consumableId: 'C008', consumableName: '一次性使用注射器', maxSingleDose: 10, unit: '支', maxDailyDose: 30, reason: '避免过度注射', applicablePatientType: '成人' },
    { id: 'DL003', consumableId: 'C012', consumableName: '气管插管', maxSingleDose: 2, unit: '根', maxDailyDose: 2, reason: '侵入性操作需严格评估', applicablePatientType: '成人' }
  ],
  insuranceIndications: [
    { diagnosisCode: 'I21.900', diagnosisName: '急性心肌梗死', allowedConsumableIds: ['C001', 'C002', 'C015', 'C016'] },
    { diagnosisCode: 'N18.900', diagnosisName: '慢性肾功能衰竭', allowedConsumableIds: ['C009', 'C010', 'C014', 'C030'] },
    { diagnosisCode: 'H25.900', diagnosisName: '老年性白内障', allowedConsumableIds: ['C003'] },
    { diagnosisCode: 'S72.000', diagnosisName: '股骨颈骨折', allowedConsumableIds: ['C004', 'C005', 'C006'] }
  ]
};

// Inline consumables data for the game
const CONSUMABLES_DATA: RawConsumable[] = [
  { id: 'C001', name: '冠状动脉支架', specification: '直径2.5-4.0mm，长度8-33mm', insuranceCategory: '甲类', insuranceCategoryName: '心血管介入类', unitPrice: 12000, unit: '枚', usageLimit: '限急性心肌梗死及择期PCI手术', applicableSurgeries: ['PCI', '冠状动脉支架植入术'], applicableDepartments: ['心内科', '导管室'], isHighValue: true },
  { id: 'C002', name: '雷帕霉素药物洗脱支架', specification: '直径2.5-4.0mm，长度8-38mm', insuranceCategory: '乙类', insuranceCategoryName: '心血管介入类', unitPrice: 15000, unit: '枚', usageLimit: '限急性心肌梗死及择期PCI手术', applicableSurgeries: ['PCI', '冠状动脉支架植入术'], applicableDepartments: ['心内科', '导管室'], isHighValue: true },
  { id: 'C003', name: '人工晶体', specification: '单焦/多焦，直径6mm', insuranceCategory: '乙类', insuranceCategoryName: '眼科材料', unitPrice: 3500, unit: '枚', applicableSurgeries: ['白内障超声乳化术', '人工晶体植入术'], applicableDepartments: ['眼科'], isHighValue: true },
  { id: 'C004', name: '骨科锁定钢板', specification: '钛合金，直形/异形', insuranceCategory: '甲类', insuranceCategoryName: '骨科材料', unitPrice: 4500, unit: '块', applicableSurgeries: ['骨折内固定术', '截骨术'], applicableDepartments: ['骨科'], isHighValue: true },
  { id: 'C005', name: '髋关节假体', specification: '陶瓷/金属，生物型/骨水泥型', insuranceCategory: '乙类', insuranceCategoryName: '骨科材料', unitPrice: 28000, unit: '套', usageLimit: '限髋关节疾病', applicableSurgeries: ['髋关节置换术'], applicableDepartments: ['骨科'], isHighValue: true },
  { id: 'C006', name: '膝关节假体', specification: 'CR型/PS型，骨水泥型/生物型', insuranceCategory: '乙类', insuranceCategoryName: '骨科材料', unitPrice: 25000, unit: '套', usageLimit: '限膝关节疾病', applicableSurgeries: ['膝关节置换术'], applicableDepartments: ['骨科'], isHighValue: true },
  { id: 'C007', name: '一次性使用输液器', specification: '普通型/精密过滤型', insuranceCategory: '甲类', insuranceCategoryName: '基础耗材', unitPrice: 3.5, unit: '支', applicableSurgeries: [], applicableDepartments: ['全院'], isHighValue: false },
  { id: 'C008', name: '一次性使用注射器', specification: '1ml/5ml/10ml/20ml/50ml', insuranceCategory: '甲类', insuranceCategoryName: '基础耗材', unitPrice: 1.2, unit: '支', applicableSurgeries: [], applicableDepartments: ['全院'], isHighValue: false },
  { id: 'C009', name: '血液透析器', specification: '高通量/低通量，膜面积1.0-2.2㎡', insuranceCategory: '甲类', insuranceCategoryName: '透析材料', unitPrice: 180, unit: '支', usageLimit: '限血液透析患者', applicableSurgeries: ['血液透析'], applicableDepartments: ['肾内科', '血液透析中心'], isHighValue: false },
  { id: 'C010', name: '血液滤过器', specification: '膜面积1.4-2.0㎡', insuranceCategory: '乙类', insuranceCategoryName: '透析材料', unitPrice: 320, unit: '支', usageLimit: '限血液透析滤过治疗', applicableSurgeries: ['血液透析滤过'], applicableDepartments: ['肾内科', '血液透析中心'], isHighValue: false },
  { id: 'C011', name: '麻醉气体监护模块', specification: '一次性使用', insuranceCategory: '乙类', insuranceCategoryName: '麻醉材料', unitPrice: 85, unit: '个', applicableSurgeries: ['全身麻醉', '椎管内麻醉'], applicableDepartments: ['麻醉科', '手术室'], isHighValue: false },
  { id: 'C012', name: '气管插管', specification: '普通/加强型，ID5.0-8.5', insuranceCategory: '甲类', insuranceCategoryName: '急救材料', unitPrice: 45, unit: '根', applicableSurgeries: ['全身麻醉', '急救气管插管'], applicableDepartments: ['麻醉科', '急诊科', 'ICU'], isHighValue: false },
  { id: 'C013', name: '中心静脉导管', specification: '单腔/双腔/三腔，规格13-20G', insuranceCategory: '甲类', insuranceCategoryName: '重症耗材', unitPrice: 120, unit: '根', applicableSurgeries: [], applicableDepartments: ['ICU', '心内科', '肿瘤科'], isHighValue: false },
  { id: 'C014', name: '连续性肾脏替代治疗管路', specification: 'CRRT专用管路套装', insuranceCategory: '乙类', insuranceCategoryName: '重症耗材', unitPrice: 450, unit: '套', usageLimit: '限ICU CRRT治疗', applicableSurgeries: ['CRRT'], applicableDepartments: ['ICU', '急诊科'], isHighValue: false },
  { id: 'C015', name: '球囊扩张导管', specification: '冠状动脉用，直径2.0-4.5mm', insuranceCategory: '乙类', insuranceCategoryName: '心血管介入类', unitPrice: 3800, unit: '根', applicableSurgeries: ['PCI', '冠状动脉成形术'], applicableDepartments: ['心内科', '导管室'], isHighValue: true },
  { id: 'C016', name: '临时起搏电极导管', specification: '单极/双极，长度120cm', insuranceCategory: '乙类', insuranceCategoryName: '心脏起搏材料', unitPrice: 1500, unit: '根', applicableSurgeries: ['临时起搏器植入术'], applicableDepartments: ['心内科', '导管室'], isHighValue: true },
  { id: 'C017', name: '猪尾型导管', specification: 'CVP监测用，4F-6F', insuranceCategory: '甲类', insuranceCategoryName: '监测材料', unitPrice: 35, unit: '根', applicableSurgeries: [], applicableDepartments: ['ICU', '心内科', '手术室'], isHighValue: false },
  { id: 'C018', name: '输血器', specification: '普通型/微检型', insuranceCategory: '甲类', insuranceCategoryName: '输血材料', unitPrice: 8, unit: '个', applicableSurgeries: [], applicableDepartments: ['全院'], isHighValue: false },
  { id: 'C019', name: '自体血液回收耗材套包', specification: '术中血液回收专用', insuranceCategory: '乙类', insuranceCategoryName: '输血材料', unitPrice: 1200, unit: '套', usageLimit: '限预计出血量>800ml的手术', applicableSurgeries: ['心脏外科手术', '骨科大型手术', '神经外科手术'], applicableDepartments: ['手术室'], isHighValue: false },
  { id: 'C020', name: '钛夹', specification: '可吸收/不可吸收，中号/大号', insuranceCategory: '乙类', insuranceCategoryName: '外科材料', unitPrice: 28, unit: '枚', applicableSurgeries: ['腹腔镜手术', '开腹手术'], applicableDepartments: ['普外科', '妇科', '泌尿外科'], isHighValue: false },
  { id: 'C021', name: '止血纱布', specification: '可吸收型，10×10cm', insuranceCategory: '乙类', insuranceCategoryName: '外科材料', unitPrice: 180, unit: '片', applicableSurgeries: ['各类手术'], applicableDepartments: ['全院手术科室'], isHighValue: false },
  { id: 'C022', name: '腹腔镜穿刺器', specification: '5mm/10mm/12mm，带通道', insuranceCategory: '乙类', insuranceCategoryName: '微创外科材料', unitPrice: 650, unit: '套', applicableSurgeries: ['腹腔镜手术'], applicableDepartments: ['普外科', '妇科', '泌尿外科'], isHighValue: false },
  { id: 'C023', name: '吻合器', specification: '直线型/圆形，一次性使用', insuranceCategory: '乙类', insuranceCategoryName: '外科材料', unitPrice: 2200, unit: '把', applicableSurgeries: ['消化道手术', '直肠手术'], applicableDepartments: ['普外科', '肛肠科'], isHighValue: true },
  { id: 'C024', name: '皮肤缝合器', specification: '钉宽3.5mm，钉数35/40/55', insuranceCategory: '甲类', insuranceCategoryName: '基础耗材', unitPrice: 85, unit: '把', applicableSurgeries: ['皮肤缝合'], applicableDepartments: ['全院手术科室'], isHighValue: false },
  { id: 'C025', name: '心外科补片', specification: '牛心包/涤纶材质，20×30mm', insuranceCategory: '乙类', insuranceCategoryName: '心外科材料', unitPrice: 8500, unit: '片', applicableSurgeries: ['心脏瓣膜手术', '先天性心脏病手术'], applicableDepartments: ['心外科'], isHighValue: true },
  { id: 'C026', name: '神经外科引流管', specification: '脑室型/硬膜外型，直径2-4mm', insuranceCategory: '乙类', insuranceCategoryName: '神经外科材料', unitPrice: 280, unit: '根', applicableSurgeries: ['颅脑手术', '脑室引流术'], applicableDepartments: ['神经外科', 'ICU'], isHighValue: false },
  { id: 'C027', name: '一次性使用麻醉穿刺包', specification: '硬膜外/腰麻联合包', insuranceCategory: '甲类', insuranceCategoryName: '麻醉材料', unitPrice: 65, unit: '个', applicableSurgeries: ['椎管内麻醉'], applicableDepartments: ['麻醉科', '手术室'], isHighValue: false },
  { id: 'C028', name: '手术后镇痛泵', specification: '持续给液型，容量100ml', insuranceCategory: '乙类', insuranceCategoryName: '镇痛材料', unitPrice: 180, unit: '个', usageLimit: '限术后镇痛', applicableSurgeries: ['各类手术后镇痛'], applicableDepartments: ['麻醉科', '手术室'], isHighValue: false },
  { id: 'C029', name: 'ICU监护导联线', specification: '心电/血氧/血压一体线', insuranceCategory: '乙类', insuranceCategoryName: '监护材料', unitPrice: 320, unit: '根', applicableSurgeries: [], applicableDepartments: ['ICU', '急诊科', '心内科'], isHighValue: false },
  { id: 'C030', name: '床旁血液滤过套包', specification: '含滤器、管路、置换液袋', insuranceCategory: '乙类', insuranceCategoryName: '重症耗材', unitPrice: 2800, unit: '套', usageLimit: '限急性肾功能衰竭、严重电解质紊乱', applicableSurgeries: ['CRRT', '血液滤过'], applicableDepartments: ['ICU', '急诊科'], isHighValue: true }
];

// Inline patient data for the game
const PATIENTS_DATA: RawPatient[] = [
  { patientId: 'P001', diagnosisCode: 'I21.900', diagnosisName: '急性前壁心肌梗死', surgeryType: 'PCI', department: '心内科', age: 58, gender: '男', insuranceType: '城镇职工', allergyHistory: ['青霉素'], pastHistory: ['高血压病史5年', '2型糖尿病3年'], specialNote: '急诊绿色通道入院，需紧急介入手术' },
  { patientId: 'P002', diagnosisCode: 'S72.000', diagnosisName: '左侧股骨颈骨折', surgeryType: '髋关节置换术', department: '骨科', age: 72, gender: '女', insuranceType: '城乡居民', pastHistory: ['骨质疏松症', '冠心病史'], specialNote: '外伤后24小时，择期手术' },
  { patientId: 'P003', diagnosisCode: 'N18.900', diagnosisName: '慢性肾功能衰竭（尿毒症期）', surgeryType: '血液透析', department: '肾内科', age: 45, gender: '男', insuranceType: '城镇职工', currentMedications: ['碳酸镧', '司维拉姆', '促红素'], pastHistory: ['高血压病史10年', '糖尿病肾病'], specialNote: '规律透析3年，今日常规透析' },
  { patientId: 'P004', diagnosisCode: 'H25.900', diagnosisName: '老年性白内障（双眼）', surgeryType: '白内障超声乳化术+人工晶体植入术', department: '眼科', age: 68, gender: '女', insuranceType: '城乡居民', pastHistory: ['高血压病史'], specialNote: '左眼视力0.1，择期手术' },
  { patientId: 'P005', diagnosisCode: 'K80.200', diagnosisName: '胆囊结石伴急性胆囊炎', surgeryType: '腹腔镜胆囊切除术', department: '普外科', age: 52, gender: '男', insuranceType: '城镇职工', allergyHistory: ['头孢菌素'], pastHistory: ['脂肪肝'], specialNote: '急诊入院，发热伴右上腹痛' },
  { patientId: 'P006', diagnosisCode: 'J18.900', diagnosisName: '重症肺炎（呼吸衰竭）', department: 'ICU', age: 65, gender: '男', insuranceType: '城镇职工', pastHistory: ['慢阻肺病史10年', '吸烟史30年'], specialNote: '呼吸机辅助通气，需CRRT治疗' },
  { patientId: 'P007', diagnosisCode: 'I63.900', diagnosisName: '急性脑梗死', surgeryType: '取栓术', department: '神经内科', age: 62, gender: '男', insuranceType: '城镇职工', allergyHistory: ['碘造影剂'], pastHistory: ['心房颤动', '高脂血症'], specialNote: '左侧肢体偏瘫，溶栓后桥接取栓' },
  { patientId: 'P008', diagnosisCode: 'M17.900', diagnosisName: '膝关节骨关节炎（重度）', surgeryType: '膝关节置换术', department: '骨科', age: 69, gender: '女', insuranceType: '城乡居民', pastHistory: ['类风湿性关节炎', '骨质疏松'], specialNote: '双膝疼痛10年，保守治疗无效' },
  { patientId: 'P009', diagnosisCode: 'O80.900', diagnosisName: '剖宫产术后', surgeryType: '二次剖宫产术', department: '产科', age: 32, gender: '女', insuranceType: '城镇职工', pastHistory: ['第一次剖宫产史'], specialNote: '孕38周，疤痕子宫，择期手术' },
  { patientId: 'P010', diagnosisCode: 'C34.900', diagnosisName: '左肺上叶腺癌（cT2aN0M0）', surgeryType: '胸腔镜左上肺叶切除术', department: '胸外科', age: 55, gender: '男', insuranceType: '城镇职工', pastHistory: ['吸烟史20年'], specialNote: '术前检查无远处转移，限期手术' },
  { patientId: 'P011', diagnosisCode: 'K63.500', diagnosisName: '结肠癌（横结肠）', surgeryType: '腹腔镜横结肠癌根治术', department: '普外科', age: 58, gender: '女', insuranceType: '城镇职工', pastHistory: [], specialNote: '术前检查提示无转移，限期手术' },
  { patientId: 'P012', diagnosisCode: 'S42.300', diagnosisName: '右侧肱骨远端骨折', surgeryType: '肱骨骨折切开复位内固定术', department: '骨科', age: 35, gender: '男', insuranceType: '城乡居民', pastHistory: [], specialNote: '车祸伤后3天，肿胀消退，择期手术' },
  { patientId: 'P013', diagnosisCode: 'N20.000', diagnosisName: '右侧肾结石伴积水', surgeryType: '输尿管镜碎石术', department: '泌尿外科', age: 42, gender: '男', insuranceType: '城镇职工', pastHistory: ['左侧肾结石病史'], specialNote: '右腰疼痛伴血尿1周' },
  { patientId: 'P014', diagnosisCode: 'I25.200', diagnosisName: '冠心病（不稳定型心绞痛）', surgeryType: '择期PCI', department: '心内科', age: 67, gender: '女', insuranceType: '城镇职工', pastHistory: ['高脂血症', '高血压病史8年'], specialNote: '药物保守治疗效果差，拟行支架植入' },
  { patientId: 'P015', diagnosisCode: 'G40.900', diagnosisName: '癫痫持续状态', department: 'ICU', age: 28, gender: '男', insuranceType: '城乡居民', pastHistory: ['癫痫病史10年', '停用抗癫痫药物'], specialNote: '持续抽搐30分钟，咪达唑仑镇静中' }
];

export class GameUI {
  private renderer: CardRenderer;
  private ruleEngine: RuleEngine;
  private leaderboard: Leaderboard;
  private difficultySelector: DifficultySelector;
  private levelManager: LevelManager;
  private weComPusher: WeComRobotPusher;
  private statsPanel: StatsPanel;
  private gameStats: ReturnType<typeof getGameStats>;
  private player!: Player;
  private ai!: Player;
  private turnManager!: TurnManager;
  private totalTurns: number;
  private timePerTurn: number;
  private difficultyConfig: GameConfig;
  private currentLevelId: number = 0;
  private isLevelMode: boolean = false;

  constructor() {
    this.renderer = new CardRenderer();
    this.ruleEngine = new RuleEngine(RULE_ENGINE_CONFIG);
    this.leaderboard = new Leaderboard();
    this.difficultySelector = difficultySelector;
    this.levelManager = createLevelManager();
    this.weComPusher = weComPusher;
    this.statsPanel = new StatsPanel();
    this.gameStats = getGameStats();
    this.totalTurns = 10;
    this.timePerTurn = 60000;
    this.difficultyConfig = {
      difficulty: '普通',
      turns: 10,
      timePerTurn: 60000,
      handSize: 7,
      includeAI: true,
      enableLLM: false,
      enableWeCom: false
    };
  }

  /**
   * 显示主菜单
   */
  async showMainMenu(): Promise<GameMode> {
    console.clear();
    console.log(this.renderer.renderTitle('耗材套包卡组谜题器'));
    console.log(chalk.green('\n  欢迎来到医用耗材合规组合训练系统！\n'));
    console.log(chalk.cyan('  ╔════════════════════════════════════════════╗'));
    console.log(chalk.cyan('  ║           消 耗 品 卡 组 游 戏              ║'));
    console.log(chalk.cyan('  ╠════════════════════════════════════════════╣'));
    console.log(chalk.cyan('  ║  🎯 学习耗材套包组合规则                   ║'));
    console.log(chalk.cyan('  ║  ⚔️  挑战AI对手                            ║'));
    console.log(chalk.cyan('  ║  📊 查看游戏统计                           ║'));
    console.log(chalk.cyan('  ║  🚪 退出                                   ║'));
    console.log(chalk.cyan('  ╚════════════════════════════════════════════╝'));

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: chalk.yellow('\n  请选择操作：'),
        choices: [
          { name: '🎯 学习模式（教学关卡）', value: 'tutorial' },
          { name: '⚔️ 挑战模式（与AI对战）', value: 'play' },
          { name: '🏆 关卡模式（正式关卡）', value: 'levels' },
          { name: '📊 查看排行榜', value: 'stats' },
          { name: '📈 查看统计', value: 'view_stats' },
          { name: '🚪 退出游戏', value: 'exit' }
        ],
        default: 'tutorial'
      }
    ]);

    switch (choice) {
      case 'tutorial': return GameMode.TUTORIAL;
      case 'play': return GameMode.PLAY;
      case 'levels':
        this.isLevelMode = true;
        return GameMode.PLAY;
      case 'stats': return GameMode.VIEW_STATS;
      case 'view_stats':
        await this.showViewStats();
        return GameMode.MAIN_MENU;
      case 'exit': return GameMode.EXIT;
      default: return GameMode.MAIN_MENU;
    }
  }

  /**
   * 运行教学模式（3个教学关卡）
   */
  async runTutorial(): Promise<void> {
    await this.runTutorialWithLevels();
  }

  /**
   * 教学关卡（使用 tutorial-levels.ts 配置）
   */
  private async runTutorialWithLevels(): Promise<void> {
    console.clear();
    console.log(this.renderer.renderTitle('教学关卡'));
    console.log(chalk.green('\n  欢迎来到教学模式！\n'));
    console.log(chalk.cyan('  在这里，你将学习耗材套包的基本规则。\n'));
    console.log(chalk.dim('  提示：按回车继续...\n'));
    await this.pressEnter();

    for (const levelConfig of TUTORIAL_LEVELS) {
      await this.runSingleTutorialLevel(levelConfig);
    }

    // Tutorial complete
    console.clear();
    console.log(this.renderer.renderTitle('教学完成'));
    console.log(chalk.green('\n  🎉 恭喜你完成了所有教学关卡！\n'));
    console.log(chalk.cyan('  现在你已经了解了：'));
    console.log(chalk.white('  • 允许组合规则'));
    console.log(chalk.white('  • 互斥检测规则'));
    console.log(chalk.white('  • 剂量限制规则'));
    console.log(chalk.dim('\n  按回车返回主菜单...\n'));
    await this.pressEnter();
  }

  /**
   * 运行单个教学关卡
   */
  private async runSingleTutorialLevel(level: TutorialLevelConfig): Promise<void> {
    console.clear();
    console.log(this.renderer.renderTitle(level.name));
    console.log(chalk.green('\n  📖 规则说明\n'));
    console.log(chalk.white('  ' + level.ruleContent.split('\n').join('\n  ')));

    console.log(chalk.dim('\n  按回车开始练习...\n'));
    await this.pressEnter();

    // Show patient context
    const patientCtx = this.normalizePatientContext(level.patientContext);
    console.clear();
    console.log(this.renderer.renderPatientContext(patientCtx));

    // Get available consumables for this level
    const availableConsumables = CONSUMABLES_DATA.filter(c => level.availableConsumableIds.includes(c.id));

    switch (level.ruleType) {
      case 'allowed_combination':
        await this.runAllowedCombinationPractice(level, availableConsumables, patientCtx);
        break;
      case 'mutual_exclusion':
        await this.runMutualExclusionPractice(level, availableConsumables, patientCtx);
        break;
      case 'dosage_limit':
        await this.runDosageLimitPractice(level, patientCtx);
        break;
    }

    // Show LLM rule explanation if available
    await this.showTutorialRuleExplanation(level);

    console.log(chalk.dim('\n  按回车继续...\n'));
    await this.pressEnter();
  }

  /**
   * 运行允许组合练习
   */
  private async runAllowedCombinationPractice(
    level: TutorialLevelConfig,
    availableConsumables: typeof CONSUMABLES_DATA,
    patientCtx: PatientContext
  ): Promise<void> {
    console.log(chalk.green(`\n  ${level.description}`));
    console.log(chalk.dim(`  （${level.hintText}）\n`));

    const choices = availableConsumables.slice(0, 5).map(c => ({
      name: `${c.id} - ${c.name} (¥${c.unitPrice})`,
      value: c.id,
      checked: false
    }));

    const { selected } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'selected',
        message: '选择耗材（按空格选择，回车确认）：',
        choices
      }
    ]);

    const selectedIds = selected as string[];
    const result = checkTutorialAnswer(level.id, selectedIds);

    console.clear();
    if (result.correct) {
      console.log(chalk.green(`\n  ✅ ${result.feedback}\n`));
    } else {
      console.log(chalk.red(`\n  ❌ ${result.feedback}\n`));
    }
  }

  /**
   * 运行互斥检测练习
   */
  private async runMutualExclusionPractice(
    level: TutorialLevelConfig,
    availableConsumables: typeof CONSUMABLES_DATA,
    patientCtx: PatientContext
  ): Promise<void> {
    console.log(chalk.green(`\n  ${level.description}`));
    console.log(chalk.dim(`  （${level.hintText}）\n`));

    console.log(chalk.white('  A. C001 + C015 (支架 + 球囊)'));
    console.log(chalk.white('  B. C001 + C002 (普通支架 + 药物支架)'));
    console.log(chalk.white('  C. C007 + C008 (输液器 + 注射器)\n'));

    const { answer } = await inquirer.prompt([
      {
        type: 'list',
        name: 'answer',
        message: '请选择正确答案：',
        choices: [
          { name: 'A. C001 + C015', value: 'A' },
          { name: 'B. C001 + C002', value: 'B' },
          { name: 'C. C007 + C008', value: 'C' }
        ],
        default: 'B'
      }
    ]);

    const selectedIds = answer === 'B' ? ['C001', 'C002'] : (answer === 'A' ? ['C001', 'C015'] : ['C007', 'C008']);
    const result = checkTutorialAnswer(level.id, selectedIds);

    console.clear();
    if (result.correct) {
      console.log(chalk.green(`\n  ✅ ${result.feedback}\n`));
    } else {
      console.log(chalk.red(`\n  ❌ ${result.feedback}\n`));
    }
  }

  /**
   * 运行剂量限制练习
   */
  private async runDosageLimitPractice(
    level: TutorialLevelConfig,
    patientCtx: PatientContext
  ): Promise<void> {
    console.log(chalk.green(`\n  ${level.description}`));
    console.log(chalk.dim(`  （${level.hintText}）\n`));

    console.log(chalk.white('  已知：C007(输液器)单次最大剂量为5支\n'));

    const { answer } = await inquirer.prompt([
      {
        type: 'list',
        name: 'answer',
        message: '患者需要使用10支输液器，是否合规？',
        choices: [
          { name: '合规', value: 'yes' },
          { name: '不合规（超过单次剂量5支）', value: 'no' }
        ],
        default: 'no'
      }
    ]);

    const result = checkTutorialAnswer(level.id, [answer]);

    console.clear();
    if (result.correct) {
      console.log(chalk.green(`\n  ✅ ${result.feedback}\n`));
    } else {
      console.log(chalk.red(`\n  ❌ ${result.feedback}\n`));
    }
  }

  /**
   * 显示教学关卡规则解释（LLM生成）
   */
  private async showTutorialRuleExplanation(level: TutorialLevelConfig): Promise<void> {
    // Try to get LLM explanation, fall back to static content
    try {
      let explanation = level.ruleContent;

      // Get related rule from engine config
      let relatedRule: PackageRule | undefined;
      if (level.relatedRuleId) {
        const allRules = [...RULE_ENGINE_CONFIG.allowedCombinations];
        relatedRule = allRules.find(r => r.id === level.relatedRuleId);
      }

      if (relatedRule && explanationGenerator.isConfigured()) {
        explanation = await explanationGenerator.generateRuleExplanation(relatedRule);
      }

      console.log(chalk.cyan('\n  📝 规则解释：'));
      console.log(chalk.white(`  ${explanation.split('\n').join('\n  ')}`));
    } catch (error) {
      // Silently skip if LLM fails - static content already shown
    }
  }

  /**
   * 标准化患者上下文（支持教学关卡配置）
   */
  private normalizePatientContext(raw: Omit<PatientContext, 'patientId'>): PatientContext {
    return {
      patientId: 'tutorial_patient',
      diagnosisCode: raw.diagnosisCode || '',
      diagnosisName: raw.diagnosisName,
      surgeryType: raw.surgeryType,
      department: raw.department,
      age: raw.age,
      gender: raw.gender as '男' | '女',
      insuranceType: (raw.insuranceType || '城镇职工') as '城镇职工' | '城乡居民' | '自费' | '其他',
      allergyHistory: raw.allergyHistory || [],
      pastHistory: raw.pastHistory || [],
      specialNote: raw.specialNote,
      currentMedications: raw.currentMedications
    };
  }

  /**
   * 运行游戏主循环
   */
  async runGame(): Promise<void> {
    // Handle level mode
    if (this.isLevelMode) {
      this.isLevelMode = false; // Reset
      await this.runLevelMode();
      return;
    }

    console.clear();
    console.log(this.renderer.renderTitle('挑战模式'));

    // Show difficulty selection first (unless already configured via custom)
    if (this.difficultyConfig.difficulty === '普通' && this.totalTurns === 10) {
      console.log(chalk.green('\n  准备与AI对手对战！\n'));
      const { startCustom } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'startCustom',
          message: '是否自定义游戏难度？',
          default: false
        }
      ]);

      if (startCustom) {
        this.difficultyConfig = await this.difficultySelector.selectDifficulty();
        this.totalTurns = this.difficultyConfig.turns;
        this.timePerTurn = this.difficultyConfig.timePerTurn;
      }
    }

    console.log(chalk.green('\n  ⚔️  准备与AI对手对战！\n'));

    // Initialize game state
    this.player = new Player('玩家', this.difficultyConfig.handSize, false);
    this.ai = new Player('AI对手', this.difficultyConfig.handSize, true);
    this.turnManager = new TurnManager(this.totalTurns, this.timePerTurn);

    // Create card deck from consumables data
    const cardDeck = this.createCardDeck();

    // Get first patient context
    const patientCtx = this.generateRandomPatientContext();

    console.log(chalk.cyan('  游戏设置：'));
    console.log(chalk.white(`  • 总回合数：${this.totalTurns}`));
    console.log(chalk.white(`  • 每回合时间：${this.timePerTurn / 1000}秒`));
    console.log(chalk.white(`  • 手牌上限：${this.difficultyConfig.handSize}张\n`));

    console.log(chalk.dim('  按回车开始游戏...\n'));
    await this.pressEnter();

    // Main game loop
    for (let turn = 1; turn <= this.totalTurns; turn++) {
      console.clear();

      // Draw cards for player
      const cardsToDeal = Math.min(3, cardDeck.length);
      const drawnCards = cardDeck.splice(0, cardsToDeal);
      this.player.addCards(drawnCards);

      // AI draws cards too
      const aiCardsToDeal = Math.min(3, cardDeck.length);
      const aiDrawnCards = cardDeck.splice(0, aiCardsToDeal);
      this.ai.addCards(aiDrawnCards);

      // Show current game state
      console.log(this.renderer.renderGameStatus(turn, this.totalTurns, this.timePerTurn, '选牌中'));
      console.log(this.renderer.renderPatientContext(patientCtx));
      console.log(chalk.green('\n  你的手牌：'));
      console.log(this.renderer.renderHand(this.player.getHand()));

      // Player selects cards
      const selectedCards = await this.selectCards(this.player.getHand(), patientCtx);

      if (selectedCards.length === 0) {
        console.log(chalk.yellow('\n  你选择了跳过本回合。'));
      } else {
        // Validate selection
        const validationResult = this.validateCards(selectedCards, patientCtx);

        // Show turn result
        await this.showTurnResult({
          turnNumber: turn,
          cardsPlayed: selectedCards,
          validationResult,
          scoreEarned: 0,
          timeBonus: 0,
          mutualExclusionBonus: 0,
          totalScore: 0,
          timeSpent: 0
        });

        // Calculate and add score
        const score = this.calculateScore(validationResult);
        this.player.addScore(score);

        // Remove played cards from hand
        for (const card of selectedCards) {
          this.player.removeCard(card.id);
        }
      }

      // AI's turn (simplified: auto-play)
      console.log(chalk.cyan('\n  AI对手正在出牌...'));
      await this.sleep(1500);

      const aiAction = this.aiDecideCards(this.ai.getHand(), patientCtx);
      if (aiAction.length > 0) {
        const aiValidation = this.validateCards(aiAction, patientCtx);
        const aiScore = this.calculateScore(aiValidation);
        this.ai.addScore(aiScore);

        for (const card of aiAction) {
          this.ai.removeCard(card.id);
        }

        console.log(chalk.dim(`  AI选择了 ${aiAction.length} 张卡，得分 +${aiScore}`));
      }

      // Show scoreboard
      console.log(chalk.yellow('\n  ─────── 本回合结束 ───────'));
      console.log(this.renderer.renderScoreBoard(this.player, this.ai));

      if (turn < this.totalTurns) {
        console.log(chalk.dim('\n  按回车进入下一回合...\n'));
        await this.pressEnter();
      }
    }

    // Game over
    await this.showGameOver({
      playerScore: this.player.getScore(),
      aiScore: this.ai.getScore(),
      totalTurns: this.totalTurns,
      turnResults: [],
      winner: this.player.getScore() > this.ai.getScore() ? 'player' : 'ai',
      finalTimeBonus: 0
    });
  }

  /**
   * 交互式选牌
   */
  async selectCards(hand: Card[], _patientContext: PatientContext): Promise<Card[]> {
    if (hand.length === 0) {
      console.log(chalk.dim('  你没有手牌。'));
      return [];
    }

    const choices = hand.map((card, index) => ({
      name: `[${index + 1}] ${card.name} - ¥${card.unitPrice} (${card.insuranceCategory})`,
      value: index.toString(),
      checked: false
    }));

    console.log(chalk.green('\n  请选择要出的卡牌（可多选）：'));
    console.log(chalk.dim('  提示：选择属于同一套包的耗材组合可获得更高得分\n'));

    const { selected } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'selected',
        message: '选择卡牌（按空格选择，回车确认）：',
        choices
      }
    ]);

    const selectedIndices = (selected as string[]).map(s => parseInt(s, 10));
    return selectedIndices.map(i => hand[i]).filter(Boolean);
  }

  /**
   * 显示回合结果
   */
  async showTurnResult(result: TurnResult): Promise<void> {
    console.clear();
    console.log(chalk.green(`\n  ═══════ 回合 ${result.turnNumber} 结果 ═══════\n`));

    console.log(chalk.white('  你出的卡牌：'));
    for (const card of result.cardsPlayed) {
      console.log(chalk.cyan(`    • ${card.name} (¥${card.unitPrice})`));
    }

    const { valid, violations, warnings, applicableRules } = result.validationResult;

    if (valid && applicableRules.length > 0) {
      console.log(chalk.green('\n  ✅ 合规！匹配以下套包规则：'));
      for (const rule of applicableRules) {
        console.log(chalk.cyan(`    ✓ ${rule.name}：${rule.description}`));
      }
    }

    if (violations.length > 0) {
      console.log(chalk.red('\n  ❌ 违规项：'));
      for (const v of violations) {
        console.log(chalk.red(`    ✗ ${v.message}`));
      }
    }

    if (warnings.length > 0) {
      console.log(chalk.yellow('\n  ⚠️  警告：'));
      for (const w of warnings) {
        console.log(chalk.yellow(`    • ${w.message}`));
      }
    }

    // Calculate score for this turn
    const score = this.calculateScore(result.validationResult);
    console.log(chalk.green(`\n  本回合得分：+${score}`));
  }

  /**
   * 显示游戏结束画面
   */
  async showGameOver(result: GameResult): Promise<void> {
    console.clear();
    console.log(this.renderer.renderTitle('游戏结束'));

    console.log(chalk.green('\n  ════════════════════════════════════════'));
    console.log(chalk.white(`     玩家得分：${result.playerScore}`));
    console.log(chalk.red(`     AI对手得分：${result.aiScore}`));
    console.log(chalk.green('  ════════════════════════════════════════\n'));

    if (result.winner === 'player') {
      console.log(chalk.bold.green('  🎉 恭喜！你战胜了AI对手！\n'));
    } else if (result.winner === 'ai') {
      console.log(chalk.yellow('  😢 AI对手获胜。继续加油！\n'));
    } else {
      console.log(chalk.cyan('  🤝 平局！\n'));
    }

    // Ask player name and save to leaderboard
    const { playerName } = await inquirer.prompt([
      {
        type: 'input',
        name: 'playerName',
        message: '请输入你的名字（用于排行榜）：',
        default: '匿名玩家'
      }
    ]);

    // Save to leaderboard
    const entry: Omit<LeaderboardEntry, 'rank'> = {
      playerName,
      score: result.playerScore,
      date: new Date().toISOString().split('T')[0],
      difficulty: 'normal',
      levelsCompleted: result.turnResults?.length || 0
    };
    this.leaderboard.addEntry(entry);

    // Try to send WeCom notification (non-blocking, graceful failure)
    if (this.weComPusher.checkWebhookConfigured()) {
      try {
        await this.weComPusher.sendGameResult(result);
      } catch (e) {
        // Silently ignore WeCom errors
      }
    }

    // Check if it's a high score
    if (this.leaderboard.isHighScore(result.playerScore)) {
      console.log(chalk.bold.yellow('\n  🏆 太棒了！你进入了排行榜！\n'));
    }

    // Track game session statistics
    const gameRecord: GameRecord = {
      date: new Date(),
      playerScore: result.playerScore,
      aiScore: result.aiScore,
      difficulty: 'normal',
      won: result.winner === 'player',
      timePlayed: this.totalTurns * (this.timePerTurn / 1000)
    };
    this.gameStats.trackSession(gameRecord);

    // Show top 10 leaderboard
    const topScores = this.leaderboard.getTopN(10);
    console.log(chalk.cyan('\n  ╔═══════════════════════════════════════╗'));
    console.log(chalk.cyan('  ║           排行榜 TOP 10                 ║'));
    console.log(chalk.cyan('  ╠═══════════════════════════════════════╣'));
    console.log(chalk.cyan('  ║  排名  名字            得分    日期   ║'));
    console.log(chalk.cyan('  ╠═══════════════════════════════════════╣'));
    for (const entry of topScores) {
      const name = entry.playerName.padEnd(12).slice(0, 12);
      const score = entry.score.toString().padStart(6);
      const date = entry.date.slice(5); // MM-DD
      console.log(chalk.cyan(`  ║ ${entry.rank.toString().padStart(2)}.  ${name}  ${score}  ${date}  ║`));
    }
    console.log(chalk.cyan('  ╚═══════════════════════════════════════╝\n'));

    console.log(chalk.dim('  按回车返回主菜单...\n'));
    await this.pressEnter();
  }

  /**
   * 显示游戏统计
   */
  async showStats(): Promise<void> {
    console.clear();
    console.log(this.renderer.renderTitle('游戏统计'));

    const topScores = this.leaderboard.getTopN(10);

    if (topScores.length === 0) {
      console.log(chalk.cyan('\n  暂无游戏记录。\n'));
    } else {
      console.log(chalk.cyan('\n  ╔═══════════════════════════════════════╗'));
      console.log(chalk.cyan('  ║           排行榜 TOP 10                 ║'));
      console.log(chalk.cyan('  ╠═══════════════════════════════════════╣'));
      console.log(chalk.cyan('  ║  排名  名字            得分    日期   ║'));
      console.log(chalk.cyan('  ╠═══════════════════════════════════════╣'));
      for (const entry of topScores) {
        const name = entry.playerName.padEnd(12).slice(0, 12);
        const score = entry.score.toString().padStart(6);
        const date = entry.date.slice(5); // MM-DD
        console.log(chalk.cyan(`  ║ ${entry.rank.toString().padStart(2)}.  ${name}  ${score}  ${date}  ║`));
      }
      console.log(chalk.cyan('  ╚═══════════════════════════════════════╝\n'));
    }

    console.log(chalk.dim('  按回车返回主菜单...\n'));
    await this.pressEnter();
  }

  /**
   * 显示统计数据（游戏统计面板）
   */
  async showViewStats(): Promise<void> {
    console.clear();
    console.log(this.statsPanel.renderFullPanel());

    console.log(chalk.dim('\n  按回车返回主菜单...\n'));
    await this.pressEnter();
  }

  /**
   * 创建卡牌堆
   */
  private createCardDeck(): Card[] {
    const cards: Card[] = [];

    for (const consumable of CONSUMABLES_DATA) {
      const isHighValue = consumable.isHighValue || consumable.unitPrice >= 10000;
      const rarity: CardRarity = isHighValue
        ? (consumable.unitPrice >= 10000 ? CardRarity.LEGENDARY : CardRarity.EPIC)
        : (consumable.unitPrice >= 5000 ? CardRarity.RARE : CardRarity.COMMON);

      cards.push({
        id: `card_${consumable.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        consumableId: consumable.id,
        name: consumable.name,
        cardType: CardType.CONSUMABLE,
        rarity,
        insuranceCategory: consumable.insuranceCategoryName,
        unitPrice: consumable.unitPrice,
        description: `${consumable.name} - ${consumable.specification || consumable.insuranceCategoryName}`,
        isUsed: false,
        applicableSurgeries: consumable.applicableSurgeries
      });
    }

    // Shuffle the deck using Fisher-Yates
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }

    return cards;
  }

  /**
   * 生成随机患者上下文
   */
  private generateRandomPatientContext(): PatientContext {
    const randomIndex = Math.floor(Math.random() * PATIENTS_DATA.length);
    return this.normalizePatient(PATIENTS_DATA[randomIndex]);
  }

  /**
   * 标准化患者数据（确保类型正确）
   */
  private normalizePatient(raw: RawPatient): PatientContext {
    return {
      patientId: raw.patientId,
      diagnosisCode: raw.diagnosisCode,
      diagnosisName: raw.diagnosisName,
      surgeryType: raw.surgeryType,
      department: raw.department,
      age: raw.age,
      gender: raw.gender as '男' | '女',
      insuranceType: raw.insuranceType as '城镇职工' | '城乡居民' | '自费' | '其他',
      allergyHistory: raw.allergyHistory,
      pastHistory: raw.pastHistory,
      specialNote: raw.specialNote,
      currentMedications: raw.currentMedications
    };
  }

  /**
   * 验证卡牌组合
   */
  private validateCards(cards: Card[], patientContext: PatientContext): ValidationResult {
    // For each card, find the corresponding consumable
    const consumables = cards.map(card => {
      return CONSUMABLES_DATA.find(c => c.id === card.consumableId);
    }).filter(Boolean) as RawConsumable[];

    if (consumables.length === 0) {
      return {
        valid: true,
        violations: [],
        warnings: [],
        applicableRules: [],
        timestamp: new Date()
      };
    }

    // Map to the format expected by rule engine
    const mappedConsumables = consumables.map(c => ({
      id: c.id,
      name: c.name,
      specification: c.specification || '',
      insuranceCategory: c.insuranceCategory,
      insuranceCategoryName: c.insuranceCategoryName,
      unitPrice: c.unitPrice,
      unit: c.unit,
      usageLimit: c.usageLimit,
      applicableSurgeries: c.applicableSurgeries,
      applicableDepartments: c.applicableDepartments,
      isHighValue: c.isHighValue,
      remark: c.remark
    }));

    return this.ruleEngine.validatePackageCombination(
      mappedConsumables as any,
      patientContext
    );
  }

  /**
   * 计算得分
   */
  private calculateScore(validationResult: ValidationResult): number {
    let score = 0;

    if (validationResult.valid) {
      score += 10; // Base score for valid combination
    }

    // Bonus for matching rules
    score += validationResult.applicableRules.length * 5;

    // Penalty for violations
    for (const v of validationResult.violations) {
      if (v.severity === 'error') {
        score -= 5;
      }
    }

    return Math.max(0, score);
  }

  /**
   * AI决定出牌
   */
  private aiDecideCards(hand: Card[], patientContext: PatientContext): Card[] {
    if (hand.length === 0) return [];

    // Simple AI: try to find a valid combination
    const rules = RULE_ENGINE_CONFIG.allowedCombinations;

    // Try pairs first
    for (let i = 0; i < hand.length; i++) {
      for (let j = i + 1; j < hand.length; j++) {
        const pair = [hand[i], hand[j]];
        const validation = this.validateCards(pair, patientContext);
        if (validation.valid && validation.applicableRules.length > 0) {
          return pair;
        }
      }
    }

    // If no valid pair, return single card
    if (hand.length > 0) {
      return [hand[0]];
    }

    return [];
  }

  /**
   * 等待回车
   */
  private async pressEnter(): Promise<void> {
    await inquirer.prompt([
      {
        type: 'input',
        name: 'continue',
        message: '',
        default: ''
      }
    ]);
  }

  /**
   * 休眠
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 显示关卡选择界面
   */
  async showLevelSelection(): Promise<number | null> {
    console.clear();
    console.log(this.renderer.renderTitle('关卡选择'));

    const unlockedLevels = this.levelManager.getUnlockedLevels();
    const allLevels = this.levelManager.getAllLevels();

    console.log(chalk.cyan('\n  ╔════════════════════════════════════════════╗'));
    console.log(chalk.cyan('  ║           关 卡 列 表                      ║'));
    console.log(chalk.cyan('  ╠════════════════════════════════════════════╣'));

    for (const level of allLevels) {
      const isUnlocked = this.levelManager.isLevelUnlocked(level.levelId);
      const status = isUnlocked ? '🔓' : '🔒';
      const difficultyColor = level.difficulty === '极难' ? chalk.red :
                              level.difficulty === '困难' ? chalk.yellow :
                              level.difficulty === '中等' ? chalk.cyan : chalk.green;
      console.log(chalk.cyan(`  ║ ${status} ${level.name.padEnd(20)} ${difficultyColor(level.difficulty.padEnd(4))} ║`));
    }

    console.log(chalk.cyan('  ╚════════════════════════════════════════════╝\n'));

    const choices = unlockedLevels.map(level => ({
      name: `${level.name} (${level.difficulty})`,
      value: level.levelId.toString()
    }));

    if (choices.length === 0) {
      console.log(chalk.red('\n  没有可用的关卡！\n'));
      return null;
    }

    const { selectedLevel } = await inquirer.prompt([
      {
        type: 'list',
        name: 'selectedLevel',
        message: chalk.yellow('请选择关卡：'),
        choices
      }
    ]);

    return parseInt(selectedLevel, 10);
  }

  /**
   * 运行关卡模式
   */
  async runLevelMode(): Promise<void> {
    // Show level selection
    const selectedLevelId = await this.showLevelSelection();
    if (selectedLevelId === null) {
      return;
    }

    // Set current level
    if (!this.levelManager.setCurrentLevel(selectedLevelId)) {
      console.log(chalk.red('\n  无法加载该关卡！\n'));
      await this.pressEnter();
      return;
    }

    const level = this.levelManager.getCurrentLevel();
    if (!level) return;

    console.clear();
    console.log(this.renderer.renderTitle(level.name));
    console.log(chalk.green(`\n  ${level.description}\n`));
    console.log(chalk.dim(`  难度：${level.difficulty}\n`));
    console.log(chalk.dim(`  提示：${level.hintText}\n`));

    console.log(chalk.dim('  按回车开始关卡...\n'));
    await this.pressEnter();

    // Initialize player for level mode
    this.player = new Player('玩家', this.difficultyConfig.handSize, false);
    this.turnManager = new TurnManager(this.totalTurns, this.timePerTurn);

    // Create card deck with available cards for this level
    const cardDeck = this.createCardDeckForLevel(level);

    // Get patient context
    const patientCtx = this.normalizeLevelPatientContext(level.patientContexts[0]);

    // Show patient context
    console.clear();
    console.log(this.renderer.renderPatientContext(patientCtx));

    console.log(chalk.green('\n  你的手牌：'));

    // Deal initial cards
    const cardsToDeal = Math.min(this.difficultyConfig.handSize, cardDeck.length);
    const drawnCards = cardDeck.splice(0, cardsToDeal);
    this.player.addCards(drawnCards);

    console.log(this.renderer.renderHand(this.player.getHand()));

    console.log(chalk.dim('\n  按回车出牌...\n'));
    await this.pressEnter();

    // Player selects cards
    const selectedCards = await this.selectCards(this.player.getHand(), patientCtx);

    let levelResult: LevelResult;
    if (selectedCards.length === 0) {
      console.log(chalk.yellow('\n  你选择了跳过本回合。'));
      levelResult = {
        passed: false,
        stars: 0,
        score: 0,
        matchedConsumables: [],
        missingRequired: level.targetPackage.requiredConsumableIds,
        violations: [],
        triggeredMutualExclusion: false,
        exceededDosageLimit: false
      };
    } else {
      // Validate selection
      const validationResult = this.validateCards(selectedCards, patientCtx);

      // Check level completion
      levelResult = this.levelManager.checkLevelCompletion(selectedCards, patientCtx, validationResult);

      // Show result
      await this.showLevelResult(levelResult, level);
    }

    // Show final result
    await this.showLevelCompletionScreen(levelResult, level);

    // Unlock next level if passed
    if (levelResult.passed && this.levelManager.hasNextLevel()) {
      this.levelManager.unlockNextLevel(selectedLevelId);
      console.log(chalk.green('\n  🎉 恭喜通关！下一关卡已解锁！\n'));
    }

    console.log(chalk.dim('\n  按回车返回主菜单...\n'));
    await this.pressEnter();
  }

  /**
   * 为关卡创建卡牌堆
   */
  private createCardDeckForLevel(level: LevelConfig): Card[] {
    const cards: Card[] = [];

    // Filter consumables that are in the level's available card pool
    const availableConsumables = CONSUMABLES_DATA.filter(c =>
      level.availableCardPool.includes(c.id)
    );

    for (const consumable of availableConsumables) {
      const isHighValue = consumable.isHighValue || consumable.unitPrice >= 10000;
      const rarity: CardRarity = isHighValue
        ? (consumable.unitPrice >= 10000 ? CardRarity.LEGENDARY : CardRarity.EPIC)
        : (consumable.unitPrice >= 5000 ? CardRarity.RARE : CardRarity.COMMON);

      cards.push({
        id: `card_${consumable.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        consumableId: consumable.id,
        name: consumable.name,
        cardType: CardType.CONSUMABLE,
        rarity,
        insuranceCategory: consumable.insuranceCategoryName,
        unitPrice: consumable.unitPrice,
        description: `${consumable.name} - ${consumable.specification || consumable.insuranceCategoryName}`,
        isUsed: false,
        applicableSurgeries: consumable.applicableSurgeries
      });
    }

    // Shuffle
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }

    return cards;
  }

  /**
   * 标准化关卡患者上下文
   */
  private normalizeLevelPatientContext(raw: LevelPatientContext): PatientContext {
    return {
      patientId: `level_${raw.diagnosisCode}`,
      diagnosisCode: raw.diagnosisCode,
      diagnosisName: raw.diagnosisName,
      surgeryType: raw.surgeryType,
      department: raw.department,
      age: raw.age,
      gender: raw.gender as '男' | '女',
      insuranceType: raw.insuranceType as '城镇职工' | '城乡居民' | '自费' | '其他',
      allergyHistory: raw.allergyHistory || [],
      pastHistory: raw.pastHistory || [],
      specialNote: raw.specialNote,
      currentMedications: raw.currentMedications
    };
  }

  /**
   * 显示关卡结果
   */
  private async showLevelResult(result: LevelResult, level: LevelConfig): Promise<void> {
    console.clear();
    console.log(chalk.green(`\n  ═══════ 关卡结果 ═══════\n`));

    if (result.passed) {
      console.log(chalk.bold.green(`  ✅ 通关成功！`));
    } else {
      console.log(chalk.bold.red(`  ❌ 通关失败`));
    }

    console.log(chalk.white(`\n  得分：${result.score}`));
    console.log(chalk.yellow(`  星星：${'⭐'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}`));

    if (result.missingRequired.length > 0) {
      console.log(chalk.red(`\n  缺失必需耗材：${result.missingRequired.join(', ')}`));
    }

    if (result.violations.length > 0) {
      console.log(chalk.red(`  违规耗材：${result.violations.join(', ')}`));
    }

    if (result.triggeredMutualExclusion) {
      console.log(chalk.red(`  ⚠️ 触发了互斥规则！`));
    }

    if (result.exceededDosageLimit) {
      console.log(chalk.red(`  ⚠️ 超出剂量限制！`));
    }
  }

  /**
   * 显示关卡完成画面
   */
  private async showLevelCompletionScreen(result: LevelResult, level: LevelConfig): Promise<void> {
    console.clear();
    console.log(this.renderer.renderTitle('关卡完成'));

    console.log(chalk.green('\n  ════════════════════════════════════════'));
    console.log(chalk.white(`     关卡：${level.name}`));
    console.log(chalk.white(`     得分：${result.score}`));
    console.log(chalk.yellow(`     星星：${'⭐'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}`));
    console.log(chalk.green('  ════════════════════════════════════════\n'));

    if (result.passed) {
      console.log(chalk.bold.green('  🎉 恭喜你通关了该关卡！\n'));

      if (this.levelManager.hasNextLevel()) {
        const nextLevel = this.levelManager.getNextLevel();
        if (nextLevel) {
          console.log(chalk.cyan(`  下一关卡：${nextLevel.name}\n`));
        }
      }
    } else {
      console.log(chalk.yellow('  😢 很遗憾，未能通关。\n'));
      console.log(chalk.dim(`  提示：${level.hintText}\n`));
    }

    // Ask player name and save to leaderboard
    const { playerName } = await inquirer.prompt([
      {
        type: 'input',
        name: 'playerName',
        message: '请输入你的名字（用于排行榜）：',
        default: '匿名玩家'
      }
    ]);

    // Save to leaderboard with level info
    const entry: Omit<LeaderboardEntry, 'rank'> = {
      playerName,
      score: result.score,
      date: new Date().toISOString().split('T')[0],
      difficulty: level.difficulty,
      levelsCompleted: result.stars
    };
    this.leaderboard.addEntry(entry);

    // Try to send WeCom notification (non-blocking, graceful failure)
    if (this.weComPusher.checkWebhookConfigured()) {
      try {
        // Send leaderboard update for high scores
        if (this.leaderboard.isHighScore(result.score)) {
          const savedEntry = this.leaderboard.getTopN(10).find(e => e.playerName === playerName);
          if (savedEntry) {
            await this.weComPusher.sendLeaderboardUpdate(savedEntry);
          }
        }
      } catch (e) {
        // Silently ignore WeCom errors
      }
    }

    // Track level game session statistics
    const levelGameRecord: GameRecord = {
      date: new Date(),
      playerScore: result.score,
      aiScore: 0, // No AI in level mode for now
      difficulty: level.difficulty,
      won: result.passed,
      timePlayed: this.totalTurns * (this.timePerTurn / 1000)
    };
    this.gameStats.trackSession(levelGameRecord);
  }
}

/**
 * 创建游戏UI实例
 */
export function createGameUI(): GameUI {
  return new GameUI();
}