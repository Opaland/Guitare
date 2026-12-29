import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const fiches = readFileSync('docs/PERSONAS.md', 'utf8')
const agents = readdirSync('.claude/agents').filter((f) => f.endsWith('.md'))
const TECHNIQUES = ['revue-personas.md', 'relecteur-adverse.md', 'verificateur-de-tests.md']

/** Les fiches : titre « ## Nom — … » puis « **Critère.** … » jusqu'à la ligne vide. */
const personas = [...fiches.matchAll(/^## (.+)\n[\s\S]*?\*\*Critère\.\*\* ([\s\S]*?)(?:\n\n|\n?$(?![\s\S]))/gm)].map((m) => ({
  titre: m[1]!,
  critere: m[2]!.replace(/\s+/g, ' ').trim(),
}))

describe('une fiche, un agent', () => {
  it('neuf personas ont une fiche', () => {
    expect(personas.map((p) => p.titre.split(' — ')[0])).toEqual(['Cédric', 'Petit Loup', 'Samia', 'Claire', 'Gaspard', 'Mamie Odile', 'Noé', 'Tonton Marc', 'Inès'])
  })

  it('chaque fiche a son agent, qui recopie son critère mot pour mot', () => {
    const contenus = agents.filter((f) => !TECHNIQUES.includes(f)).map((f) => readFileSync(`.claude/agents/${f}`, 'utf8').replace(/\s+/g, ' '))
    expect(contenus).toHaveLength(personas.length)
    for (const p of personas) {
      const agent = contenus.find((c) => c.includes(`« ${p.titre} »`))
      expect(agent, p.titre).toBeDefined()
      expect(agent, p.titre).toContain(p.critere)
    }
  })

  it('aucun agent persona ne peut écrire dans le dépôt', () => {
    for (const f of agents) expect(readFileSync(`.claude/agents/${f}`, 'utf8'), f).toMatch(/^disallowedTools: Write, Edit/m)
  })
})
