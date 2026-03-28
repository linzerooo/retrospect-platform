/**
 * Дефолтные колонки доски по шаблону ретроспективы.
 * Шаблон «Поиск корневых причин» (starfish) — одна категория для карточек-проблем.
 */

function getDefaultColumnsForTemplate(template) {
  switch (template) {
    case 'starfish':
      return [
        { id: 'problems', title: 'Проблемы, с которыми вы столкнулись', description: '', order: 0 },
      ];
    case '4l':
      return [
        { id: 'liked', title: 'Liked', description: '', order: 0 },
        { id: 'learned', title: 'Learned', description: '', order: 1 },
        { id: 'lacked', title: 'Lacked', description: '', order: 2 },
        { id: 'longed', title: 'Longed for', description: '', order: 3 },
      ];
    case 'start-stop-continue':
      return [
        { id: 'start', title: 'Start', description: '', order: 0 },
        { id: 'stop', title: 'Stop', description: '', order: 1 },
        { id: 'continue', title: 'Continue', description: '', order: 2 },
      ];
    case 'sailboat':
      return [
        { id: 'wind', title: 'Wind', description: '', order: 0 },
        { id: 'anchor', title: 'Anchor', description: '', order: 1 },
        { id: 'rocks', title: 'Rocks', description: '', order: 2 },
        { id: 'island', title: 'Island', description: '', order: 3 },
      ];
    default:
      return [
        { id: 'problems', title: 'Проблемы, с которыми вы столкнулись', description: '', order: 0 },
      ];
  }
}

module.exports = { getDefaultColumnsForTemplate };
