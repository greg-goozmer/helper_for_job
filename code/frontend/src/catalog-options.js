export const companyLabels = {
  yandex: 'Яндекс', tbank: 'Т-Банк', ozon: 'Ozon', avito: 'Авито',
  sber: 'Сбер', wb: 'Wildberries', alfa: 'Альфа-Банк', vtb: 'ВТБ', vk: 'VK', mts: 'МТС'
};
export const roleLanguages = {
  backend: ['Python', 'Go', 'Java', 'Kotlin', 'C#', 'C++', 'PHP', 'Rust', 'JavaScript', 'TypeScript'],
  frontend: ['JavaScript', 'TypeScript']
};
export const languageNames = [...new Set(Object.values(roleLanguages).flat())];
