/**
 * Luật chơi cho chế độ đấu bot: Luyện tập (vô hạn), Đặt bom (4 hiệp thắng),
 * Đồng đội 4v4, Sinh tồn (6 đợt), FFA (5 phút / 30 mạng) và Gun Game.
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
  tdm: {
    id: 'tdm',
    name: 'ĐỒNG ĐỘI',
    tag: 'Team Deathmatch',
    desc: 'Bạn cùng 3 đồng đội bot đấu 4 bot địch. Đội đạt 40 mạng trước hoặc dẫn điểm khi hết 5 phút sẽ thắng.',
    duration: 300,
    scoreLimit: 40,
    bots: 7,
    allyCount: 3,
    weaponFree: true,
    teamMode: true,
  },
  survival: {
    id: 'survival',
    name: 'SINH TỒN',
    tag: 'Survival',
    desc: 'Chống 6 đợt bot mạnh dần. Bạn có 3 mạng, hạ sạch mỗi đợt để sang đợt tiếp và hoàn thành sinh tồn.',
    duration: 0,
    scoreLimit: 0,
    bots: 3,
    weaponFree: true,
    survival: true,
    waves: 6,
    lives: 3,
    intermission: 5,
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

export const MODE_IDS = ['practice', 'bomb', 'tdm', 'survival', 'ffa', 'gungame'];

export function getMode(id) {
  return MODES[id] || MODES.ffa;
}
