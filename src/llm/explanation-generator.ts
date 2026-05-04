/**
 * LLM 合规解释生成器
 * 调用 Claude API 生成自然语言合规解释和规则解析
 * 优雅降级：无 API key 时返回预设文本
 */

import type { Violation, Warning, PackageRule, MutualExclusion, DosageLimit, PatientContext } from '../types/index.js';

/**
 * LLM 提供者配置
 */
interface LLMConfig {
  apiKey: string;
  model: string;
  maxTokens: number;
}

/**
 * 预设解释文本（API key 不存在时使用）
 */
const PRESET_EXPLANATIONS: Record<Violation['type'], string> = {
  mutual_exclusion: '这两件耗材属于互斥组合，根据医保套包规则，同一组内的耗材不可同时使用。',
  dosage_overflow: '该耗材的累计剂量超过了允许的最大阈值，超量使用可能导致医保拒付。',
  indication_mismatch: '该耗材的医保适应证与患者诊断不匹配，请确认是否符合医保报销条件。',
  surgery_mismatch: '该耗材不适用于当前手术类型，可能导致费用无法结算。',
  quantity_violation: '该耗材的数量超过了套包允许的最大数量限制。'
};

/**
 * LLM 解释生成器类
 */
export class LLMExplanationGenerator {
  private config: LLMConfig | null = null;
  private fallbackMode: boolean = true;

  constructor() {
    this.loadConfig();
  }

  /**
   * 加载 LLM 配置
   */
  private loadConfig(): void {
    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (apiKey && apiKey.length > 0 && apiKey !== 'your_key_here') {
      this.config = {
        apiKey,
        model: 'claude-opus-4-6-20251101',
        maxTokens: 1024
      };
      this.fallbackMode = false;
    } else {
      this.config = null;
      this.fallbackMode = true;
    }
  }

  /**
   * 检查是否配置了 API key
   */
  isConfigured(): boolean {
    return !this.fallbackMode;
  }

  /**
   * 调用 Claude API
   */
  private async callClaude(prompt: string): Promise<string> {
    if (this.fallbackMode || !this.config) {
      throw new Error('API key not configured');
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.config.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Claude API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json() as { content: Array<{ text: string }> };
    return data.content[0]?.text || '无解释';
  }

  /**
   * 生成违规解释
   */
  async generateViolationExplanation(
    violation: Violation,
    patientCtx: PatientContext
  ): Promise<string> {
    if (this.fallbackMode) {
      return this.getPresetViolationExplanation(violation, patientCtx);
    }

    const prompt = this.buildViolationPrompt(violation, patientCtx);

    try {
      return await this.callClaude(prompt);
    } catch (error) {
      console.warn(`LLM call failed: ${error}, falling back to preset`);
      return this.getPresetViolationExplanation(violation, patientCtx);
    }
  }

  /**
   * 获取预设违规解释
   */
  private getPresetViolationExplanation(violation: Violation, patientCtx: PatientContext): string {
    const baseExplanation = PRESET_EXPLANATIONS[violation.type] || '未知违规类型';

    const contextInfo = `患者信息：${patientCtx.diagnosisName}，${patientCtx.surgeryType || '未指定手术'}，${patientCtx.department || '未指定科室'}`;

    return `${baseExplanation}\n${contextInfo}\n涉及耗材：${violation.involvedConsumables.join('、')}`;
  }

  /**
   * 构建违规解释 prompt
   */
  private buildViolationPrompt(violation: Violation, patientCtx: PatientContext): string {
    return `你是医院耗材合规专员，负责解释医保套包规则的违规原因。

患者信息：
- 诊断：${patientCtx.diagnosisName}（${patientCtx.diagnosisCode || '无编码'}）
- 手术类型：${patientCtx.surgeryType || '未指定'}
- 科室：${patientCtx.department || '未指定'}
- 年龄：${patientCtx.age || '未知'}岁

违规详情：
- 类型：${violation.type}
- 描述：${violation.message}
- 涉及耗材：${violation.involvedConsumables.join('、')}
- 严重程度：${violation.severity}

请用简洁的中文（50字以内）解释这个违规的原因，并给出整改建议。
只输出解释文字，不要有其他内容。`;
  }

  /**
   * 生成规则解释
   */
  async generateRuleExplanation(rule: PackageRule): Promise<string> {
    if (this.fallbackMode) {
      return this.getPresetRuleExplanation(rule);
    }

    const prompt = this.buildRulePrompt(rule);

    try {
      return await this.callClaude(prompt);
    } catch (error) {
      console.warn(`LLM call failed: ${error}, falling back to preset`);
      return this.getPresetRuleExplanation(rule);
    }
  }

  /**
   * 获取预设规则解释
   */
  private getPresetRuleExplanation(rule: PackageRule): string {
    const details = [
      `规则名称：${rule.name}`,
      `描述：${rule.description}`,
      `适用手术：${rule.applicableSurgery || '通用'}`,
      `适用科室：${rule.applicableDepartment || '通用'}`,
      `允许组合：${rule.allowedConsumableIds.length} 种耗材`
    ].join('\n');

    return details;
  }

  /**
   * 构建规则解释 prompt
   */
  private buildRulePrompt(rule: PackageRule): string {
    return `你是医院耗材合规专员，负责解释医保套包规则。

规则详情：
- 名称：${rule.name}
- 描述：${rule.description}
- 适用手术类型：${rule.applicableSurgery || '通用'}
- 适用科室：${rule.applicableDepartment || '通用'}
- 允许的耗材数量范围：${rule.minQuantity || 1} - ${rule.maxQuantity || '不限'}
- 优先级：${rule.priority}

请用简洁的中文（80字以内）解释这条规则的核心要点和合规要求。
只输出解释文字，不要有其他内容。`;
  }

  /**
   * 生成互斥规则解释
   */
  async generateMutualExclusionExplanation(exclusion: MutualExclusion): Promise<string> {
    if (this.fallbackMode) {
      return `互斥组「${exclusion.groupName}」：${exclusion.consumableIds.join('、')} 不可同时使用。原因：${exclusion.reason}`;
    }

    const prompt = `解释医保耗材互斥规则：${exclusion.groupName}，互斥原因：${exclusion.reason}。请用30字以内简洁说明。`;

    try {
      return await this.callClaude(prompt);
    } catch (error) {
      return `互斥组「${exclusion.groupName}」：${exclusion.consumableIds.join('、')} 不可同时使用。`;
    }
  }

  /**
   * 生成剂量限制解释
   */
  async generateDosageLimitExplanation(limit: DosageLimit): Promise<string> {
    if (this.fallbackMode) {
      return `${limit.consumableName}单次最大${limit.maxSingleDose}${limit.unit}，日最大${limit.maxDailyDose}${limit.unit}。原因：${limit.reason}`;
    }

    const prompt = `解释耗材剂量限制：${limit.consumableName}，单次最大${limit.maxSingleDose}${limit.unit}，日最大${limit.maxDailyDose}${limit.unit}，原因：${limit.reason}。请用40字以内简洁说明。`;

    try {
      return await this.callClaude(prompt);
    } catch (error) {
      return `${limit.consumableName}单次最大${limit.maxSingleDose}${limit.unit}，日最大${limit.maxDailyDose}${limit.unit}。`;
    }
  }

  /**
   * 生成扩展场景
   */
  async generateScenarioExpansion(
    patientCtx: PatientContext,
    difficulty: 'easy' | 'medium' | 'hard'
  ): Promise<PatientContext[]> {
    if (this.fallbackMode) {
      return this.getPresetScenarios(patientCtx, difficulty);
    }

    const prompt = this.buildScenarioPrompt(patientCtx, difficulty);

    try {
      const response = await this.callClaude(prompt);
      return this.parseScenariosFromResponse(response, patientCtx);
    } catch (error) {
      console.warn(`LLM scenario generation failed: ${error}`);
      return this.getPresetScenarios(patientCtx, difficulty);
    }
  }

  /**
   * 获取预设场景
   */
  private getPresetScenarios(
    baseCtx: PatientContext,
    difficulty: 'easy' | 'medium' | 'hard'
  ): PatientContext[] {
    const count = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;
    const scenarios: PatientContext[] = [];

    for (let i = 0; i < count; i++) {
      scenarios.push({
        ...baseCtx,
        patientId: `${baseCtx.patientId || 'patient'}_variant_${i + 1}`,
        diagnosisName: `${baseCtx.diagnosisName}${['(变异型)', '(复杂型)', '(典型型)'][i] || ''}`
      });
    }

    return scenarios;
  }

  /**
   * 构建场景生成 prompt
   */
  private buildScenarioPrompt(
    patientCtx: PatientContext,
    difficulty: 'easy' | 'medium' | 'hard'
  ): string {
    return `基于以下患者上下文，生成 ${difficulty === 'easy' ? '1' : difficulty === 'medium' ? '2' : '3'} 个变体场景。

原始患者信息：
- 诊断：${patientCtx.diagnosisName}
- 手术类型：${patientCtx.surgeryType || '未指定'}
- 科室：${patientCtx.department || '未指定'}

难度：${difficulty}

每个变体应该修改诊断名称或手术类型，使场景有所不同。
请以 JSON 数组格式输出，每个场景包含 diagnosisName、surgeryType、department、age、gender 字段。
只输出 JSON，不要有其他内容。`;
  }

  /**
   * 从 LLM 响应解析场景
   */
  private parseScenariosFromResponse(
    response: string,
    baseCtx: PatientContext
  ): PatientContext[] {
    try {
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const scenarios = JSON.parse(jsonMatch[0]) as Omit<PatientContext, 'patientId'>[];
        return scenarios.map((s, i) => ({
          ...s,
          patientId: `${baseCtx.patientId || 'patient'}_variant_${i + 1}`
        }));
      }
    } catch (error) {
      console.warn(`Failed to parse scenarios: ${error}`);
    }

    return this.getPresetScenarios(baseCtx, 'medium');
  }
}

/**
 * 默认导出单例
 */
export const explanationGenerator = new LLMExplanationGenerator();