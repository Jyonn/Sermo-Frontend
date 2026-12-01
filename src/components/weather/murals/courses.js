// Source coordinates follow individual limestone courses in mosaic-sun.webp.
// The last point is inside the curl. Half-widths are in reference pixels.
export const courses = [
  {
    // The wide outer fold of the principal cloud, from the far left to its core.
    color: '#983a24', period: 160, source: 126, rows: 3, offset: 38,
    points: [
      [-65,397,21],[-23,436,30],[22,441,28],[61,424,28],[96,396,28],
      [132,350,31],[167,317,33],[205,295,31],[251,287,26],[293,292,24],
      [331,306,24],[359,332,23],[375,362,21],[370,391,19],[352,417,17],
      [326,432,16],[302,433,14],[280,424,12],[269,406,10],[274,389,9],
      [287,381,8],[301,386,7],[307,397,5],[302,406,2],
    ],
  },
  {
    // A lower gold-edged tail leading into the curl immediately left of the sun.
    color: '#355950', period: 132, source: 117, rows: 2, offset: 22,
    points: [
      [170,476,5],[206,492,10],[250,500,15],[298,494,17],[356,481,19],
      [405,462,16],[454,443,18],[482,413,18],[503,393,18],[532,383,16],
      [560,381,14],[587,387,12],[605,406,10],[608,426,10],[597,443,9],
      [581,451,8],[565,444,7],[561,433,5],[570,426,2],
    ],
  },
  {
    // The small forecloud curls back left from the sweep below the sun.
    color: '#41506b', period: 116, source: 34, rows: 2, offset: 59,
    points: [
      [704,548,5],[675,561,10],[638,571,13],[596,575,13],[556,571,14],
      [522,558,15],[502,538,15],[497,517,12],[510,500,10],[531,496,9],
      [548,506,8],[553,524,7],[542,539,6],[524,539,5],[518,528,3],
    ],
  },
];
