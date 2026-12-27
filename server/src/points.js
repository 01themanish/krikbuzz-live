export const buckets = [
  '0-5',
  '6-10',
  '11+'
];

export function score(bucket, runs) {
  const actual = runs <= 5 ? 0 : runs <= 10 ? 1 : 2;
  return {
    actualBucket: buckets[actual],
    actualRuns: runs,
    points: [
      10,
      3,
      0
    ][Math.abs(actual - buckets.indexOf(bucket))]
  };
}
