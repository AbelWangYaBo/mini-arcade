import { icon } from '../lib/icons.js';

const MODES = [
  { id: 'quiz', href: '#/play/idiom', label: '限时拼字', iconName: 'clock' },
  { id: 'handle', href: '#/play/idiom?mode=handle', label: '汉兜', iconName: 'sparkles' },
  { id: 'feihua', href: '#/play/idiom?mode=feihua', label: '飞花令', iconName: 'book' },
  { id: 'jielong', href: '#/play/idiom?mode=jielong', label: '接龙', iconName: 'flame' },
];

export function idiomModeNavMarkup(active = 'quiz') {
  return `
    <nav class="idiom-mode-nav" aria-label="字字成章玩法">
      ${MODES.map(
        (mode) =>
          `<a class="idiom-mode-tab${mode.id === active ? ' is-active' : ''}" href="${mode.href}"${mode.id === active ? ' aria-current="page"' : ''}>${icon(mode.iconName, 15)} ${mode.label}</a>`,
      ).join('')}
    </nav>
  `;
}
