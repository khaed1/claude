import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
const want='1ab6b934103afcc72d7fd3659e297084303b39df';
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),want);
assert.equal(execFileSync('git',['diff','HEAD','--','src','schemas','docs'],{encoding:'utf8'}),'');
const groups = {
  submitter: [
    ['src/persistence/admission-curation.ts',['checkFresh']],
    ['src/persistence/admission-archive.ts',['admissionHistory']],
    ['src/persistence/admission-store.ts',['checkAdmissionLinks','appendAdmissionRecords']],
  ],
  intake: [
    ['src/persistence/admission-curation.ts',['checkDetermination','checkFresh']],
    ['src/persistence/admission-decisions.ts',['verifyDecisionFacts']],
    ['src/admission/intake.ts',['readAdmissionIntake','effects','publicFindings','admissionFinding']],
    ['src/persistence/export.ts',['verifyRevisions','verifyOperations','restoreArchive']],
    ['src/admission/current.ts',['accessScopes']],
  ],
  findings: [
    ['src/admission/gates.ts',['checkFindings']],
    ['src/persistence/admission-archive.ts',['checkDecision','admissionHistory']],
    ['src/persistence/references.ts',['admissionReferences']],
    ['src/persistence/admission-store.ts',['checkAdmissionLinks']],
  ],
  embedded: [
    ['src/persistence/admission-curation.ts',['checkPublicAdmissionReferences']],
    ['src/persistence/admission-archive.ts',['admissionHistory']],
    ['src/persistence/references.ts',['admissionReferences']],
  ],
  delegates: [
    ['src/contracts/canonical/admission.ts',['validateAdmissionRecord']],
    ['src/contracts/canonical/admission/rules.ts',['admissionRuleIssues','commonRules']],
    ['src/persistence/admission-store.ts',['validateLinks','checkSubject','checkAdmissionRow']],
    ['src/persistence/export.ts',['createArchiveService']],
    ['src/persistence/memory-store.ts',['appendRevision']],
    ['src/persistence/postgres/index.ts',['encodeRevision','insertRevisions']],
    ['src/persistence/postgres/rows.ts',['decodeRevision']],
    ['src/persistence/manifest-parts.ts',['verifyParts']],
    ['src/contracts/canonical/records.ts',['validateCanonicalRecord']],
    ['src/persistence/discovery-memory.ts',['indexRevision']],
    ['src/persistence/postgres/discovery.ts',['checked','indexRevisions']],
    ['src/persistence/discovery.ts',['projectDiscovery']],
  ],
};
const results=[];
for(const [rule,files] of Object.entries(groups)) {
  const start = results.length;
  for(const [file,names] of files) {
    const text=readFileSync(file,'utf8');
    assert.equal(text,execFileSync('git',['show',`${want}:${file}`],{encoding:'utf8'}));
    const root=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
    const definitions=new Map();
    const walk=n=>{if(ts.isFunctionDeclaration(n)&&n.name) definitions.set(n.name.text,n);ts.forEachChild(n,walk);};
    walk(root);
    const line=n=>root.getLineAndCharacterOfPosition(n.getStart(root)).line+1;
    for(const name of names) {
      const node=definitions.get(name);assert.ok(node,`${file} ${name}`);
      const calls=[],guards=[];
      const scan=n=>{
        if(ts.isCallExpression(n)) {
          calls.push(`${line(n)}:${n.expression.getText(root)}`);
          if(['valid','authorized','current','requireValid','check'].includes(n.expression.getText(root)))
            guards.push(`${line(n)}:${n.getText(root)}`);
        }
        if(ts.isIfStatement(n)) guards.push(`${line(n)}:if (${n.expression.getText(root)})`);
        ts.forEachChild(n,scan);
      };
      scan(node);
      const end=root.getLineAndCharacterOfPosition(node.end).line+1;
      results.push([rule,file,name,line(node),end,calls,guards]);
      if(process.argv.includes('--details')) console.log(`${file}:${line(node)}-${end} ${name} calls=${calls.length} guards=${guards.length}`);
      if(process.argv.includes('--details')) {
        console.log('CALLS '+calls.join(' | '));
        console.log('GUARDS\n'+guards.join('\n'));
        console.log(text.split('\n').slice(line(node)-1,end).map((s,i)=>`${line(node)+i}: ${s}`).join('\n'));
      }
    }
  }
  const visits = results.slice(start);
  console.log(`${rule}: definitions=${visits.length} calls=${visits.reduce((n,r)=>n+r[5].length,0)} guards=${visits.reduce((n,r)=>n+r[6].length,0)}; live=P(i); replay=P(i)+local B(i)`);
}
// Check schema branch contents as parsed data, not a string-presence inference.
const schema=JSON.parse(readFileSync('schemas/admission/admission-record.v1.schema.json','utf8'));
assert.equal(schema.$defs.archiveCandidate.dependentRequired.previousRevisionId[0],'revisionReason');
console.log(`pinned source comparison: ${results.length} definition visits; schema predecessor/reason dependency verified; exit 0`);
