/**
 * Luật chơi cho chế độ đấu bot: Luyện tập (vô hạn), Đặt bom (4 hiệp thắng),
 * FFA (5 phút / 30 mạng) và Gun Game (mỗi mạng lên một cấp súng).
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
  bomb: {
    id: 'bomb',
    name: 'ĐẶT BOM',
    tag: 'Bomb Defusal',
    desc: 'Bạn tấn công: tìm điểm A/B, giữ E đặt bom rồi bảo vệ nó 40 giây. Bot sẽ gỡ bom. Thắng 4 hiệp.',
    duration: 0,
    scoreLimit: 0,
    bots: 5,
    weaponFree: true,
    bomb: true,
    roundTime: 100,
    bombTime: 40,
    plantTime: 3.2,
    defuseTime: 9,
    roundWins: 4,
    intermission: 4,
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

export const MODE_IDS = ['practice', 'bomb', 'ffa', 'gungame'];

export function getMode(id) {
  return MODES[id] || MODES.ffa;
}
