/**
 * Luật chơi cho chế độ đấu bot. Chỉ những chế độ có luật hoàn chỉnh mới
 * được mở trong menu: Luyện tập (vô hạn), FFA (5 phút / 30 mạng) và
 * Gun Game (mỗi mạng lên một cấp súng, 7 mạng để thắng).
 */
export const MODES = {
  practice: {
    id: 'practice',
    name: 'LUYỆN TẬP',
    tag: 'Practice',
    desc: 'Đấu 6 bot vô hạn, tự chọn vũ khí. Rèn ngắm và tập bản đồ.',
    duration: 0,
    scoreLimit: 0,
    bots: 6,
    weaponFree: true,
  },
  ffa: {
    id: 'ffa',
    name: 'FREE FOR ALL',
    tag: 'Free For All',
    desc: 'Mọi người đánh lẫn nhau. 5 phút, ai đạt 30 mạng trước thì thắng.',
    duration: 300,
    scoreLimit: 30,
    bots: 6,
    weaponFree: true,
  },
  gungame: {
    id: 'gungame',
    name: 'GUN GAME',
    tag: 'Gun Game',
    desc: 'Mỗi mạng hạ gục tiến một cấp súng. Hoàn thành 7 cấp để thắng.',
    duration: 360,
    scoreLimit: 7,
    bots: 6,
    weaponFree: false,
    startSlot: 0,
  },
};

export const MODE_IDS = ['practice', 'ffa', 'gungame'];

export function getMode(id) {
  return MODES[id] || MODES.ffa;
}
