import { describe, expect, it } from 'vitest'
import { buildAnswerPrompt } from './siteContext'

describe('prompt de rédaction ancrée', () => {
  it('contient les faits vérifiés et les routes réelles', () => {
    const prompt = buildAnswerPrompt({
      intent: 'search',
      role: 'PUBLIC',
      listings: {
        city: 'Monastir',
        totalElements: 1,
        listings: [{
          id: 100,
          title: 'Studio meublé proche campus',
          city: 'Monastir',
          district: 'Sidi El Hani',
          monthlyCostText: '480 TND (480 000 millimes)',
        }],
      },
    })

    expect(prompt).toContain('FAITS VÉRIFIÉS')
    expect(prompt).toContain('/listings')
    expect(prompt).toContain('Studio meublé proche campus')
  })
})
