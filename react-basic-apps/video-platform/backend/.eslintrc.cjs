module.exports = {
  parser: '@typescript-eslint/parser',
  extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended'],
  env: { node: true, es2021: true },
  parserOptions: { ecmaVersion: 12, sourceType: 'module' },
  rules: {
    '@typescript-eslint/no-explicit-any': 'off'
  }
};
