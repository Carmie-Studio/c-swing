// Where to watch a tour player swing: links to videos of the tours, magazines, club makers and the
// players themselves. Only links. Nothing is copied, and nothing loads before the golfer taps one.
//   name: [[YouTube id, what it shows: front, side, both or '' when nobody noted it, channel], ...]
// Checked with YouTube's oEmbed service in December 2026.

export const WATCH = {
  'Rory McIlroy': [['P3YksJdejog', 'both', 'TaylorMade Golf'], ['JNfICoWJALU', 'both', 'PGA Tour'], ['BmRL2K-rz0Q', 'both', 'PGA Tour']],
  'Scottie Scheffler': [['3aEOgrOHy78', 'front', 'TaylorMade Golf'], ['ubsB3Fn8AkE', 'both', 'PGA Tour'], ['owzGBdsq7WM', 'front', 'PGA Tour']],
  'Xander Schauffele': [['YFUw4fM1Hc8', 'front', 'United States Golf Association (USGA)'], ['XZ8nyYTkJ24', 'both', 'PGA Tour']],
  'Collin Morikawa': [['EbkzEtHICjw', 'side', 'TaylorMade Golf'], ['9XhRgYaY6Ko', 'both', 'PGA Tour']],
  'Jon Rahm': [['KN837Eda6rM', 'both', 'PGA Tour'], ['UneM6c7tEvc', '', 'DP World Tour']],
  'Bryson DeChambeau': [['JVs03yGP-tc', 'front', 'DP World Tour'], ['zpWKtyPQSzU', '', 'DP World Tour']],
  'Tommy Fleetwood': [['U-oSwekRqEE', 'both', 'PGA Tour'], ['K6PrFaGDZv8', 'side', 'DP World Tour']],
  'Hideki Matsuyama': [['hio9uj9KATs', 'front', 'PGA Championships'], ['_FFpwpxfQis', 'both', 'PGA Tour'], ['X6x7JLn-v6A', 'side', 'PGA Tour']],
  'Adam Scott': [['bPb8nVtJeJk', 'both', 'PGA Tour'], ['3iSVlb9EJ1A', 'side', 'DP World Tour']],
  'Tony Finau': [['imcDbj5Y-VA', 'both', 'PGA Tour']],
  'Shane Lowry': [['Oaz_KNcXCEw', 'both', 'Golf Monthly'], ['QgZkdeCYztU', 'both', 'PGA Tour'], ['C3tay5-vyoU', 'side', 'DP World Tour']],
  'Ludvig Åberg': [['12liY6rlFzc', 'both', 'PGA Tour'], ['jIBWHoOg0A4', '', 'DP World Tour']],
  'Matt Fitzpatrick': [['bAL0INa1iIM', 'both', 'PGA Tour']],
  'Rickie Fowler': [['_fmqptzNT8c', 'side', 'Golf Monthly'], ['rIOZOb8Qu_k', 'both', 'PGA Tour']],
  'Ernie Els': [['ebJmX66wqBo', 'both', 'PGA Tour Champions'], ['223EvekS7h0', 'both', 'PGA Tour Champions'], ['kOEvFODbb6M', 'side', 'DP World Tour']],
  'Fred Couples': [['ikvR2xILi2U', 'both', 'PGA Tour Champions']],
  'Bernhard Langer': [['PMf5FLnrnbY', 'side', 'PGA Championships'], ['35tpyiaz388', 'both', 'PGA Tour Champions']],
  'J.J. Spaun': [['eTmKkV_CNjc', 'both', 'Golf Channel']],
  'Brian Harman': [['7dRmLGx2rFU', '', 'PGA Tour']],
  'Phil Mickelson': [['RjtX6yECeus', 'both', 'PGA Tour'], ['ChQl19Az5Ys', '', 'PGA Tour']],
  'Bubba Watson': [['Qrk4zW757IM', 'front', 'Golf.com'], ['y5XUtzSYaGE', 'side', 'PGA Tour']],
  'Akshay Bhatia': [['MRmdgrLuBcU', 'both', 'PGA Tour']],
  'Miyu Yamashita': [['ofXsXwt4P1c', 'both', 'ALBA TV'], ['QofUbraO6K8', 'both', 'ALBA TV'], ['H8v-PPz4nkM', 'side', 'Miyu Yamashita']],
  'Ayaka Furue': [['qgWFmqUfzVE', 'both', 'ALBA TV'], ['20ckwGt9Xms', 'both', 'ALBA TV'], ['g5UxSr7ueB0', 'side', 'Bridgestone Sports']],
  'Ai Miyazato': [['lxqjaZntcI4', 'side', 'Bridgestone Sports'], ['ymOlhefI2qs', '', 'Bridgestone Sports']],
  'Nasa Hataoka': [['Scf-l55LVzM', 'both', 'ALBA TV'], ['TvezTUJs3Og', '', 'LPGA Korea'], ['HtWx-YSvkbc', '', 'LPGA Korea']],
  'Jeeno Thitikul': [['XJ3cKTmFslc', 'front', 'LPGA'], ['2RC3jgQpDqc', 'side', 'LPGA'], ['OM0kwmw2Jjk', 'side', 'Callaway Golf']],
  'Brooke Henderson': [['zxiiJ3dPjJY', 'both', 'Ladies European Tour'], ['h2avZ17pNYE', 'side', 'LPGA'], ['mbNZIhk69lI', 'side', 'LPGA']],
  'Sei Young Kim': [['C8KuUTJzzBI', 'side', 'LPGA'], ['7plR1E9C9HQ', 'front', 'LPGA Korea'], ['qUXcNSgDTgM', '', 'LPGA Korea']],
  'Lydia Ko': [['Rz0AxDg65zk', 'side', 'LPGA'], ['KWmNgg1VpJ0', 'side', 'LPGA'], ['OyMVVnWUf4Y', 'front', 'LPGA']],
  'Minjee Lee': [['qvzP_fnSFmY', 'front', 'LPGA'], ['9IhMmPGzMxs', 'side', 'LPGA'], ['0moivWs_Hgs', 'front', 'LPGA']],
  'Jin Young Ko': [['RQsaKcORiwM', 'front', 'LPGA Korea'], ['Wwt_9nDGfio', 'both', 'SBS Golf'], ['QNa1s9fSBAc', 'both', 'SBS Golf']],
  'Inbee Park': [['DFRHuNCtANA', 'side', 'LPGA Korea'], ['6vS6-fYfqkQ', '', 'LPGA Korea'], ['sWE3uBpA3c4', 'side', 'SBS Golf']],
  'Charley Hull': [['QwykuAD2Fbs', 'side', 'LPGA'], ['EmfIL-U3y8I', 'front', 'LPGA'], ['cc09GWV6cno', '', 'LPGA']],
  'Leona Maguire': [['p6lk4qmuRfc', 'both', 'Ladies European Tour'], ['fwg96num7cw', '', 'LPGA Korea'], ['RdDSiHh6rr0', '', 'Ladies European Tour']],
  'Annika Sorenstam': [['giNkCJyzDbA', 'both', 'Annika Sorenstam'], ['JM-mCzcZe7M', '', 'Annika Sorenstam'], ['k42vq40PBpE', 'front', 'Golf Digest']],
  'Ariya Jutanugarn': [['HFXab9_hG7Q', 'side', 'LPGA Korea']],
  'Haeran Ryu': [['SzuaheYckLw', 'side', 'LPGA Korea'], ['7zEvRC_UuEk', 'front', 'SBS Golf'], ['lv7EBelcyFE', '', 'LPGA Korea']],
  'Nelly Korda': [['SWlysj3oszk', 'both', 'Ladies European Tour'], ['9oDhWSlXA6A', 'side', 'LPGA'], ['G9-1cY7EdZI', 'side', 'LPGA']],
  'Anna Nordqvist': [['W7voOE31ifA', 'both', 'Ladies European Tour']],
  'Lexi Thompson': [['gkBcV2IxWJ0', 'front', 'Ladies European Tour'], ['uwXxourOe4c', '', 'LPGA'], ['wBKTggisc34', '', 'LPGA Korea']],
  'Tiger Woods': [['2VdZ6YWx0Z4', 'both', 'PGA Tour'], ['WarBqfJopjg', 'both', 'PGA Tour'], ['fyuQfxyrjZ8', 'both', 'DP World Tour']],
  'Justin Rose': [['e-nunBYOk2c', 'side', 'DP World Tour'], ['u5hHLZH_QNY', 'side', 'Golf Monthly']],
  'Viktor Hovland': [['SLT6jijiZWE', 'both', 'DP World Tour'], ['mMO5ol7ddzw', '', 'PGA Tour']],
  'Min Woo Lee': [['llvE4FiXDa0', 'both', 'DP World Tour'], ['fzha1porOL0', 'front', 'Callaway Golf'], ['Txo0_-mKwCk', '', 'PGA Tour']],
  'Rose Zhang': [['agWK_aDPew8', 'front', 'United States Golf Association (USGA)'], ['vA3pA5UfbcI', 'side', 'United States Golf Association (USGA)'], ['cHKIVW9eZUM', '', 'LPGA Korea']],
  'Lilia Vu': [['sEvZxdK2nKA', 'side', 'LPGA Korea']],
  'Christo Lamprecht': [['nQyzYMBxbg4', '', 'PGA Tour']],
  'Padraig Harrington': [['0KxQfdhGtsU', 'both', 'Golf Monthly'], ['RgjdnYcp4h4', '', 'PGA Tour Champions'], ['Rk_hjGv-qSU', 'front', 'PGA Tour']],
  'Matt Kuchar': [['sUcwqvFXF9E', 'both', 'PGA Tour'], ['pAe19UQ8MUw', 'side', 'PGA Tour']],
  'Kiradech Aphibarnrat': [['y7BJ63DO7W4', 'front', 'PGA Tour']],
  'Jim Furyk': [['eFsAU7h4u78', 'both', 'PGA Tour'], ['sHDGq8os1GQ', 'side', 'PGA Tour'], ['ztvaFyRYNIY', '', 'PGA Tour Champions']],
  'Hyo Joo Kim': [['l_QHveBcSuA', 'front', 'LPGA Korea'], ['tNnLJeX6yCE', 'side', 'LPGA Korea'], ['dfIdaJAOocU', '', 'LPGA Korea']],
  'Catriona Matthew': [['RIZpqh6Meiw', 'both', 'Ladies European Tour']],
};

/** Videos of this player, the ones from the same side as the golfer's own video first. */
export function videosOf(name, view) {
  const side = view === 'face_on' ? 'front' : 'side', rank = ([, shows]) => (shows === side ? 0 : shows === 'both' ? 1 : 2);
  return [...(WATCH[name] ?? [])].sort((a, b) => rank(a) - rank(b)).slice(0, 2).map(([id, shows, channel]) => ({ url: `https://www.youtube.com/watch?v=${id}`, channel, same: shows === side || shows === 'both' }));
}
