#!/usr/bin/env node
'use strict';
// Validate the knowledge graph and assessment contracts before app integration.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../curriculum/guangdong-2027');
const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
const sources = read('sources.json');
const sourceIds = new Set(sources.sources.map(source => source.id));
assert.equal(sourceIds.size, sources.sources.length, 'duplicate source id');
for (const source of sources.sources) {
  assert.ok(source.title && source.publisher && source.status, source.id);
  assert.equal(new URL(source.url).protocol, 'https:', source.id);
  assert.ok(source.supports.length && source.doesNotEstablish.length, source.id);
}
let total = 0;
for (const subject of ['chinese', 'biology']) {
  const data = read(subject + '.json');
  assert.equal(data.subject, subject);
  assert.equal(data.targetYear, 2027);
  assert.equal(data.appTitle.length, 4);
  assert.equal(data.status, 'content-blueprint');
  const groups = new Set(data.groups.map(group => group.id));
  const nodes = new Map(data.nodes.map(node => [node.id, node]));
  assert.equal(nodes.size, data.nodes.length, subject + ': duplicate node');
  assert.equal(groups.size, data.groups.length, subject + ': duplicate group');
  for (const id of data.sourceIds) assert.ok(sourceIds.has(id), 'unknown source: ' + id);
  for (const group of groups) assert.ok(data.nodes.some(node => node.group === group), group + ': empty group');
  for (const node of data.nodes) {
    assert.match(node.id, /^[a-z][a-z0-9-]+$/);
    assert.ok(groups.has(node.group), node.id + ': unknown group');
    for (const key of ['title', 'cue', 'misconception', 'transferTask', 'sourceMapping']) {
      assert.ok(typeof node[key] === 'string' && node[key].trim(), node.id + ': missing ' + key);
    }
    assert.ok(node.method.length >= 2 && node.method.every(step => step.trim()), node.id + ': method steps');
    assert.equal(new Set(node.prerequisites).size, node.prerequisites.length, node.id + ': duplicate prerequisites');
    for (const id of node.prerequisites) assert.ok(nodes.has(id), node.id + ': unknown prerequisite ' + id);
  }
  const visited = new Set(), active = new Set();
  function visit(id) {
    assert.ok(!active.has(id), subject + ': cyclic prerequisite at ' + id);
    if (visited.has(id)) return;
    active.add(id);
    nodes.get(id).prerequisites.forEach(visit);
    active.delete(id);
    visited.add(id);
  }
  nodes.forEach(node => visit(node.id));
  assert.ok(data.nodes.some(node => node.prerequisites.length === 0));
  assert.equal(new Set(data.examples.map(example => example.id)).size, data.examples.length);
  for (const example of data.examples) {
    assert.ok(nodes.has(example.nodeId), example.id + ': unknown node');
    assert.ok(example.stem && example.skill && example.provenance, example.id);
    assert.ok(['basic', 'transfer'].includes(example.mode), example.id);
    if (example.kind === 'choice-with-reason') {
      for (const [options, answer] of [['options', 'answer'], ['reasons', 'reasonAnswer']]) {
        assert.ok(example[options].length >= 2, example.id);
        assert.equal(new Set(example[options]).size, example[options].length, example.id + ': duplicate choices');
        assert.ok(Number.isInteger(example[answer]) && example[answer] >= 0 && example[answer] < example[options].length, example.id + ': invalid answer');
      }
      assert.ok(example.solution.length >= 2, example.id + ': no explanation');
    } else {
      assert.equal(example.kind, 'constructed-response');
      assert.ok(example.referenceAnswer && example.rubric.length >= 2 && example.assessment, example.id);
      assert.match(example.assessment, /no keyword-only|not official exam scoring/);
    }
  }
  const contract = data.appContract;
  assert.deepEqual(contract.personas, ['gentle', 'spicy']);
  assert.equal(contract.automaticCrossModeResume, false);
  assert.equal(contract.independentReviewMinHours, 24);
  assert.equal(contract.aiFeedbackCountsAsIndependentPass, false);
  assert.deepEqual(contract.draftIdentity, ['app', 'node', 'skill', 'questionVersion']);
  if (data.official2027Exam.verification === 'pending') {
    for (const key of ['durationMinutes', 'maxScore', 'questionCount', 'recitationList']) {
      assert.equal(data.official2027Exam[key], null, 'unverified 2027 field: ' + key);
    }
  }
  assert.equal(data.historicalExamReference.year, 2026);
  total += nodes.size;
  console.log(`${data.appTitle}: ${groups.size} groups, ${nodes.size} nodes, ${data.examples.length} examples; graph and assessment contracts valid`);
}
console.log(`Validated ${total} method nodes. This checks data structure, not full curriculum coverage or app behavior.`);
