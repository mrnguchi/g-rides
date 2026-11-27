const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

test('car cards survive missing registry exports and pick them up on the next render', () => {
  const registry = {};
  const exports = {};
  const source = fs.readFileSync(path.join(__dirname, '../src/components/CarCardImage.tsx'), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === 'react') return { useState: () => [{ width: 140, height: 112 }, () => {}] };
      if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }) };
      if (name === 'react-native') return { Image: Object.assign(() => {}, { resolveAssetSource: () => ({ width: 100, height: 100 }) }), View: 'View', StyleSheet: { create: s => s } };
      if (name.includes('developmentVehicleImages')) return registry;
      if (name.includes('vehicleImages')) return {};
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const renderScale = () => exports.CarCardImage({ source: 42 }).props.children.props.style[1].transform[0].scale;
  assert.equal(renderScale(), 1);
  registry.developmentVehicleImages = [42];
  assert.ok(renderScale() > 1);
});
