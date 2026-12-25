/** BT12: the icons a bot can take in Atril; OpenBot keeps none. */
export const BOT_ICONS = ['bots', 'a-search', 'avisos', 'mr', 'a-tool', 'lock', 'a-read', 'a-run'] as const
export type BotIcon = (typeof BOT_ICONS)[number]
