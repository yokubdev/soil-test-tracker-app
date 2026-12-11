import { formatMeasured, NUTRIENTS, nutrientWord } from 'modules/targets';
import type { Nutrient } from 'types';
import type { NutrientSummary } from './summary';

type Nutrients = Record<Nutrient, NutrientSummary>;

/** "Phosphorus and potash are below target across the whole field" */
export function attentionTitle(needs: Nutrient[], nutrients: Nutrients): string {
  const whole = needs.every((n) => nutrients[n].samplesBelow === nutrients[n].samplesWithValue);
  const verb = needs.length > 1 ? 'are' : 'is';
  return `${capitalize(joinAnd(needs.map(nutrientWord)))} ${verb} below target${whole ? ' across the whole field' : ''}`;
}

/** One sentence per low nutrient, then a note on the ones that are fine. */
export function attentionDetail(needs: Nutrient[], nutrients: Nutrients): string {
  const sentences = needs.map((n) => {
    const s = nutrients[n];
    if (s.max?.qualifier === '<')
      return `Every ${n} result came back under the lab's detection limit (${formatMeasured(s.max, 0)} ppm).`;
    return `${s.samplesBelow} of ${s.samplesWithValue} ${n} results are low, the lowest ${formatMeasured(s.min, n === 'pH' ? 1 : 0)}.`;
  });
  const fine = NUTRIENTS.filter((n) => !needs.includes(n) && nutrients[n].status === 'within');
  if (fine.length) {
    const names = fine.map(nutrientWord).join(' and ');
    sentences.push(`${capitalize(names)} ${fine.length > 1 ? 'are' : 'is'} on target.`);
  }
  return sentences.join(' ');
}

function joinAnd(words: string[]): string {
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];
}

// "pH" keeps its lower-case p at the start of a sentence.
function capitalize(s: string): string {
  return s.startsWith('pH') ? s : s.charAt(0).toUpperCase() + s.slice(1);
}
