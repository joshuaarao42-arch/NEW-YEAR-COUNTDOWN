/** Icons drawn on a pixel grid so they match the world. */
function Pixels({ rows, colors, label, className }: { rows: string[]; colors?: Record<string, string>; label?: string; className?: string }) {
  const w = rows[0].length, h = rows.length
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={colors?.[c] ?? 'currentColor'} />)))}
    </svg>
  )
}
type P = { className?: string; label?: string }

export const Heart = (p: P) => (
  <Pixels {...p} colors={{ r: '#ff3b4e', l: '#ff8c96', d: '#b3142a' }} rows={['.rr...rr.', 'rlrr.rrrr', 'rlrrrrrrd', 'rrrrrrrrd', '.rrrrrrd.', '..rrrrd..', '...rrd...', '....d....']} />
)
export const SoundOn = (p: P) => <Pixels {...p} rows={['.....#......', '....##...#..', '...###.#..#.', '######..#.#.', '######..#.#.', '######..#.#.', '...###.#..#.', '....##...#..', '.....#......']} />
export const SoundOff = (p: P) => <Pixels {...p} rows={['.....#......', '....##......', '...###.#..#.', '######..##..', '######..##..', '######.#..#.', '...###......', '....##......', '.....#......']} />
export const NextSong = (p: P) => <Pixels {...p} rows={['##...##...##', '####.####.##', '############', '############', '####.####.##', '##...##...##']} />
export const Replay = (p: P) => <Pixels {...p} rows={['...#.......', '..##.......', '.########..', '..##.....#.', '...#.....#.', '.........#.', '.#.......#.', '.#.......#.', '..#######..']} />
export const Sliders = (p: P) => <Pixels {...p} rows={['...##......', '#######.###', '...##......', '...........', '.......##..', '##.########', '.......##..', '...........', '..##.......', '######.####', '..##.......']} />
export const Rocket = (p: P) => (
  <Pixels {...p} colors={{ r: '#f4f7ff', w: '#8fb4ff', y: '#ffc64a', o: '#ffd98a' }} rows={['....r....', '...rrr...', '..rrrrr..', '..wwwww..', '..rrrrr..', '..wwwww..', '..rrrrr..', '.r.yyy.r.', '....o....', '....y....']} />
)
export const Expand = (p: P) => <Pixels {...p} rows={['####...####', '#.........#', '#.........#', '#.........#', '...........', '...........', '...........', '#.........#', '#.........#', '#.........#', '####...####']} />
export const Shrink = (p: P) => <Pixels {...p} rows={['...#...#...', '...#...#...', '...#...#...', '####...####', '...........', '...........', '...........', '####...####', '...#...#...', '...#...#...', '...#...#...']} />
export const Hourglass = (p: P) => (
  <Pixels {...p} colors={{ f: '#8a5a1e', s: '#ffc64a', g: '#dff6ff' }} rows={['fffffffff', '.g.....g.', '.gsssssg.', '..gsssg..', '...gsg...', '..g.s.g..', '.g.sss.g.', '.gsssssg.', 'fffffffff']} />
)
export const Close = (p: P) => <Pixels {...p} rows={['##...##', '.##.##.', '..###..', '..###..', '.##.##.', '##...##']} />
