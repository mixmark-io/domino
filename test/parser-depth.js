'use strict';
var assert = require('assert');
var domino = require('../lib');

// Like Chrome, the HTML parser stops nesting once 512 elements are open: a
// new element is then appended to the parent of the current node. Unless
// noted otherwise, the expected values match Chrome's parser.

// The largest number of element ancestors of any element under `root`.
function maxAncestors(root) {
  var max = 0, stack = [[root, 0]];
  while (stack.length) {
    var entry = stack.pop(), node = entry[0], depth = entry[1];
    if (node.nodeType === 1 && depth > max) max = depth;
    for (var child = node.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 1) stack.push([child, node.nodeType === 1 ? depth + 1 : depth]);
    }
  }
  return max;
}

function nested(depth, inner) {
  return '<div>'.repeat(depth) + (inner || '') + '</div>'.repeat(depth);
}

exports.parserDepth = {
  'keeps markup below the limit unchanged': function() {
    var input = nested(511);
    var doc = domino.createDocument(input);
    assert.strictEqual(doc.body.innerHTML, input);
    assert.strictEqual(maxAncestors(doc), 512);
  },

  'appends elements past the limit to the parent of the current node': function() {
    var doc = domino.createDocument(nested(512));
    assert.strictEqual(doc.body.innerHTML, nested(510, '<div></div><div></div>'));
    assert.strictEqual(maxAncestors(doc), 512);
  },

  'parses deeply nested elements without deep nesting': function() {
    var depth = 10000;
    var markup = '<div>'.repeat(depth) + 'hello' + '</div>'.repeat(depth);
    var doc = domino.createDocument('<body>' + markup + '</body>');
    assert.strictEqual(doc.body.textContent, 'hello');
    assert.strictEqual(doc.body.getElementsByTagName('div').length, depth);
    assert.strictEqual(maxAncestors(doc), 512);
  },

  'keeps content after the deep part in its parent': function() {
    var doc = domino.createDocument('<div id=outer><section>' + nested(1000, 'x') +
      '</section><p>after</p></div><p>end</p>');
    assert.strictEqual(doc.getElementById('outer').lastChild.outerHTML, '<p>after</p>');
    assert.strictEqual(doc.body.children.length, 2);
    assert.strictEqual(doc.body.lastChild.outerHTML, '<p>end</p>');
  },

  'parses a table at the limit': function() {
    var doc = domino.createDocument('<div>'.repeat(600) +
      '<table><tr><td>cell</td><td>cell2</td></tr></table><p>after</p><p>end</p>');
    assert.strictEqual(doc.body.textContent, 'cellcell2afterend');
    assert.strictEqual(doc.getElementsByTagName('td').length, 2);
    assert.strictEqual(maxAncestors(doc), 512);
  },

  'keeps elements after a select at the limit': function() {
    var doc = domino.createDocument('<div>'.repeat(600) +
      '<select><option>a</option><option>b</option></select><p>after</p><b>bold</b><p>end</p>');
    assert.strictEqual(doc.body.textContent, 'abafterboldend');
    assert.strictEqual(doc.getElementsByTagName('option').length, 2);
    assert.strictEqual(doc.getElementsByTagName('p').length, 2);
    assert.strictEqual(doc.getElementsByTagName('b')[0].textContent, 'bold');
  },

  'parses a select in a table at the limit': function() {
    var doc = domino.createDocument('<div>'.repeat(600) + '<table><tr><td><select><option>a<tr>x');
    assert.strictEqual(doc.body.textContent, 'xa');
    assert.strictEqual(doc.getElementsByTagName('tr').length, 2);
    assert.strictEqual(maxAncestors(doc), 512);
  },

  'bounds the tree built by the adoption agency algorithm': function() {
    // Chrome does not bound this case and nests 2,002 levels deep.
    var doc = domino.createDocument('<b><div>x</b>'.repeat(2000));
    assert.strictEqual(doc.body.textContent, 'x'.repeat(2000));
    assert.ok(maxAncestors(doc) <= 513, 'depth ' + maxAncestors(doc));
  }
};
