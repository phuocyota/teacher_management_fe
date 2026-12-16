export function getQuestionAnswerOptions(question) {
  const answers = [question?.answers ?? []].flat();
  const nestedIds = new Set(answers.map((answer) => answer?.nextContent).filter(Boolean));

  return answers.filter((answer) => answer?.id && !nestedIds.has(answer.id)).sort((first, second) => {
    const firstLabel = first.meta?.importOptionLabel;
    const secondLabel = second.meta?.importOptionLabel;
    if (firstLabel && secondLabel && firstLabel !== secondLabel) return firstLabel.localeCompare(secondLabel);
    const firstOrder = first.orderNo ?? Number.MAX_SAFE_INTEGER;
    const secondOrder = second.orderNo ?? Number.MAX_SAFE_INTEGER;
    return firstOrder - secondOrder || (first.createdAt ?? '').localeCompare(second.createdAt ?? '');
  });
}

export function buildAnswerParts(answer, answersById) {
  const parts = [];
  const visited = new Set();
  for (let part = answer; part && !visited.has(part.id); part = answersById.get(part.nextContent)) {
    parts.push(part);
    visited.add(part.id);
  }
  return parts;
}

export function questionContentParts(question) {
  if (question.chain?.length) return question.chain;
  const parts = [];
  const visited = new Set();

  function append(part) {
    if (!part || visited.has(part.id ?? part)) return;
    parts.push(part);
    visited.add(part.id ?? part);
    [part.nextContentDetails ?? []].flat().forEach(append);
  }
  append(question);
  return parts;
}

export const byOrderNo = (first, second) => (first.orderNo ?? 0) - (second.orderNo ?? 0);
