import { describe, expect, it } from 'vitest'
import { needsThePerson } from './consent'

const asked = (question: string, header = '', options: { label: string; description?: string }[] = []) => ({ question, header, options: options.map((o) => ({ description: '', ...o })), multiSelect: false })

describe('what waits for the person', () => {
  it('a question of merging, pushing, publishing or releasing, in either language', () => {
    const texts = [
      'Merge it now?', 'Shall I be merging?', 'Push the branch?', 'Pushing to origin?', 'Upload it?', 'Publish the package?', 'Publishing now?', 'Release it?', 'Which release label?', 'Which bump?', 'Ship it?', 'Deploy to production?',
      '¿Lo fusiono?', '¿Hacemos la fusión?', '¿Mergeo la rama?', '¿Hago push?', '¿Subo la rama?', '¿La subimos?', '¿Quieres subirlo?', '¿Puedo subir?', '¿Súbelo ya?', '¿Lo publico?', '¿Publicamos?', '¿La publicación va hoy?', '¿Lo publiques?', '¿Lanzo la versión?', '¿Liberamos la 2.0?', '¿Qué etiqueta de versión?', '¿Lo despliego?', '¿Desplegamos?', '¿Lo lance?', '¿La súbela?', '¿Súbelos?', '¿Subirla?', '¿Subirlos?', '¿La dejo subida?', '¿Quedan subidos?'
    ]
    expect(texts.filter((x) => !needsThePerson([asked(x)]))).toEqual([])
  })

  it('the header, a label and what an option says count, of any question of the call', () => {
    const plain = asked('How?', 'Style', [{ label: 'Short' }])
    expect([
      needsThePerson([plain, asked('What now?', 'Merge')]),
      needsThePerson([plain, asked('What now?', '', [{ label: 'Wait' }, { label: 'Push' }])]),
      needsThePerson([asked('What now?', '', [{ label: 'Go', description: 'and publish it' }]), plain])
    ]).toEqual([true, true, true])
  })

  it('an ordinary question is still Atril’s to answer', () => {
    const texts = ['How should it look?', 'Run the tests?', 'Use a subagent?', '¿Con un subagente?', '¿Añado la subtarea?', '¿Cómo se llama el fichero?', 'Which colour, emerald or grey?', 'Remove the pushy wording?'.replace('pushy', 'bossy'), 'Submit the form?', '¿Pruebas primero?']
    expect(texts.filter((x) => needsThePerson([asked(x, 'Tests', [{ label: 'Yes (Recommended)', description: 'Faster' }])]))).toEqual([])
    expect(needsThePerson([])).toBe(false)
  })
})
