export const resourceTypes = [
  ['PDF', 'Giáo án PDF'],
  ['VIDEO', 'Video dạy mẫu'],
  ['LESSON', 'Bài giảng E-Learning'],
];

export const resourceSources = [
  ['ONLINE', 'Liên kết online'],
  ['OFFLINE', 'Liên kết offline'],
];

export const resourceFields = resourceSources.flatMap(([source]) =>
  resourceTypes.map(([type, label]) => ({ source, type, label, name: `${source}_${type}` })),
);

export function readResourceFields(resources = []) {
  return Object.fromEntries(resourceFields.map(({ name, source, type }) => [
    name,
    resources.find((resource) => resource.source === source && resource.type === type)?.url ?? '',
  ]));
}

export function buildResources(values, existing = []) {
  const hidden = existing.filter((resource) => !resourceFields.some(
    ({ type, source }) => type === resource.type && source === resource.source,
  ));
  const edited = resourceFields.flatMap(({ name, type, source }) => {
    const url = values[name]?.trim();
    return url ? [{ type, source, url }] : [];
  });
  return [...hidden.map(({ type, source, url }) => ({ type, source, url })), ...edited];
}

function numericCode(value) {
  return value !== '' && Number.isFinite(Number(value));
}

export function compareCourseCodes(a, b) {
  const first = String(a.code ?? '').trim();
  const second = String(b.code ?? '').trim();
  if (numericCode(first) && numericCode(second)) return Number(first) - Number(second);
  if (numericCode(first) !== numericCode(second)) return numericCode(first) ? -1 : 1;
  return first.localeCompare(second, 'vi');
}
