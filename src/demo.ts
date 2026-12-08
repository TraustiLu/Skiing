import type { DemoActivity } from './resort.ts'

// Synthetic completion fixtures keyed to public OSM way IDs. No recorded GPS or health data.
const example = (id: string, name: string, date: string, full: number[], partial: Array<[number, number]>): DemoActivity => ({
  id, name, date,
  descents: [
    ...full.map((way) => ({ pisteId: `osm-way-${way}`, coverage: 1 })),
    ...partial.map(([way, coverage]) => ({ pisteId: `osm-way-${way}`, coverage })),
  ],
})

export const demoActivities = [
  example('tignes-demo', 'Tignes morning', '24 Jan 2026',
    [23139341, 23139637, 23139771, 23139905, 30686926, 30686935, 47374115, 47374117,
      47374118, 47377047, 56681520, 94376859, 221981324, 330481983, 46658406, 52876764],
    [[46771222, 0.62], [47377057, 0.53], [56681536, 0.69]]),
  example('bellevarde-demo', 'Bellevarde & La Daille', '25 Jan 2026',
    [30721458, 30721468, 30721485, 30721487, 32359615, 32362863, 47494170, 212028503,
      245614126, 330486926, 342118175, 450069767, 94376929, 89475180, 56681513],
    [[47419359, 0.58], [32362852, 0.36], [47419367, 0.47]]),
  example('fornet-demo', 'Le Fornet afternoon', '26 Jan 2026',
    [30686939, 30700554, 30700556, 30700560, 30708204, 30708419, 30708757, 30736396,
      47478625, 53221379, 148902807, 330765569, 330765573, 751028405, 30736403, 32359615],
    [[30730414, 0.64], [47493504, 0.57], [30686940, 0.41]]),
]
