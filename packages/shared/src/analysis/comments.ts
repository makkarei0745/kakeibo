import { formatYen } from '../money';
import { anchorContext, annualExpenseForecastYen, formatDiffYen, savingsRatePercent } from './compute';
import type { AnalysisInput } from './types';

const MIN_MONTHS_FOR_TREND = 2;

export function generateAnalysisComments(input: AnalysisInput): string[] {
  const lines: string[] = [];
  const { anchorYm, monthlyTotals, categoryBreakdown, budgetRows, fixedVariable, dataMonthCount } =
    input;

  if (dataMonthCount < 1) {
    return ['まだ十分な取引データがありません。支出や収入を登録すると、ここに分析コメントが表示されます。'];
  }

  const { current, prevMonth, prevYear } = anchorContext(input);

  if (current && prevMonth && current.expenseYen > 0 && prevMonth.expenseYen > 0) {
    const diff = current.expenseYen - prevMonth.expenseYen;
    if (diff !== 0) {
      const dir = diff > 0 ? '増加' : '減少';
      lines.push(`今月の支出は前月より${formatYen(Math.abs(diff))}${dir}しています（${formatDiffYen(diff)}）。`);
    } else {
      lines.push('今月の支出は前月と同水準です。');
    }
  }

  if (current && prevYear && current.expenseYen > 0 && prevYear.expenseYen > 0) {
    const yDiff = current.expenseYen - prevYear.expenseYen;
    if (Math.abs(yDiff) >= 1000) {
      const dir = yDiff > 0 ? '多く' : '少なく';
      lines.push(`前年同月と比べて支出は${formatYen(Math.abs(yDiff))}${dir}なっています。`);
    }
  }

  if (current) {
    const rate = savingsRatePercent(current.incomeYen, current.expenseYen);
    if (rate != null) {
      lines.push(`今月の貯蓄率は ${rate}% です（収入 ${formatYen(current.incomeYen)}、支出 ${formatYen(current.expenseYen)}）。`);
    } else if (current.expenseYen > 0 && current.incomeYen === 0) {
      lines.push('今月は収入が未登録のため貯蓄率を算出できません。収入を登録すると精度が上がります。');
    }
  }

  const overBudget = budgetRows.filter((b) => b.budgetYen > 0 && b.actualYen > b.budgetYen);
  if (overBudget.length > 0) {
    const top = [...overBudget].sort((a, b) => b.actualYen - b.budgetYen - (a.actualYen - a.budgetYen))[0];
    const over = top.actualYen - top.budgetYen;
    lines.push(
      `${top.categoryName}が予算を${formatYen(over)}超過しています（予算 ${formatYen(top.budgetYen)}）。`,
    );
  }

  const totalExp = categoryBreakdown.reduce((s, c) => s + c.totalYen, 0);
  const variableTotal = fixedVariable.variableYen + fixedVariable.fixedYen;
  if (variableTotal > 0 && fixedVariable.variableYen > 0) {
    const top = [...categoryBreakdown].sort((a, b) => b.totalYen - a.totalYen)[0];
    if (top && totalExp > 0) {
      const share = Math.round((top.totalYen / totalExp) * 1000) / 10;
      if (share >= 25) {
        lines.push(`${top.name}が今月の支出全体の約 ${share}% を占めています。`);
      }
    }
    const fixedShare = Math.round((fixedVariable.fixedYen / variableTotal) * 1000) / 10;
    if (fixedShare >= 40) {
      lines.push(`固定費の割合は約 ${fixedShare}% です。サブスクや定期支払の見直し候補があるか確認してみてください。`);
    }
  }

  if (dataMonthCount >= MIN_MONTHS_FOR_TREND) {
    const forecast = annualExpenseForecastYen(monthlyTotals, anchorYm);
    if (forecast != null && forecast > 0) {
      lines.push(
        `これまでの月平均から、${anchorYm.slice(0, 4)}年の支出はおおよそ ${formatYen(forecast)} になる見込みです。`,
      );
    }
  }

  if (lines.length < 2 && dataMonthCount < MIN_MONTHS_FOR_TREND) {
    lines.push('データが蓄積されると、前月比や費目別の傾向をより詳しく分析できます。');
  }

  return lines.slice(0, 4);
}