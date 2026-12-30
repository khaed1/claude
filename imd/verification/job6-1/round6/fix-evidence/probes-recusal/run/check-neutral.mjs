import assert from 'node:assert/strict'
import { recusalIndex, recusalEntriesAllowed, participantsAllowed,
  storedAssignmentsAllow } from '/tmp/claude-0/s/737402252396/scratchpad/j61/wt/r6-recusal/dist/admission/current.js'

function snapshot(second, repeat) {
  const idx = recusalIndex()
  for (const [candidateId, description, intakeRevisionId] of [
    ['X','alpha','p'], ['G','omega','p'],
    ['Z','omega','u'], ['W','psi','u']
  ]) idx.observeCandidate({collectionId:'community', candidateId,
    subject:{kind:'unresolved', description}, intake:{intakeRevisionId}})
  const at = id => idx.bound('community', id)
  const pending = conflict => ({actorId:'A', conflict, scope:'This package.',
    replacement:{kind:'pending'}})
  const x = pending('Contributor to p.')
  const w = pending('Contributor to u.')
  const assignment = {...w, replacement:{kind:'designated',
    actorId:'C', process:'Charter.'}}
  function accept(id, recorder, entry) {
    assert.ok(recusalEntriesAllowed(at(id), recorder, [entry]))
    idx.note('community', id, recorder, [entry])
  }
  accept('X','A',x)
  assert.equal(participantsAllowed(at('G'),['A']),false)
  assert.deepEqual(at('Z'),[])
  if (second) {
    accept('W','A',w)
    accept('W','B',assignment)
    // shape-only (old list form):     assert.deepEqual(at('Z'),[w,assignment])
    assert.ok(storedAssignmentsAllow(at('Z'),'C','declined'))
    assert.ok(!storedAssignmentsAllow(at('Z'),'B','declined'))
  }
  assert.deepEqual(at('G'),[x])
  if (repeat) accept('G','B',structuredClone(x))
  if (!second) assert.deepEqual(at('Z'),[])
  // shape-only (old list form):   if (second) assert.deepEqual(at('W'),[w,assignment])
  const z = at('Z')
  return [participantsAllowed(z,['A']), z.at(-1)?.replacement.kind ?? 'none',
    storedAssignmentsAllow(z,'C','declined'),
    storedAssignmentsAllow(z,'C','deferred')].join(' ')
}
console.log('Z: A-eligible latest C-decline C-defer')
console.log('single',snapshot(false,true))
const before = snapshot(true,false)
const after = snapshot(true,true)
console.log('before',before)
console.log('after',after)
console.log('stable',before === after)
if (before !== after) process.exitCode = 1
