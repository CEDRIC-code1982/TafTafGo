/**
 * Architecture boundaries (Clean Architecture), checked by `npm run check:arch`.
 *
 * Layers, from the outside in:
 *   presentation  src/features, src/components, src/hooks, src/navigation
 *   orchestration src/state (TanStack Query hooks calling the services)
 *   business      packages/domain, the @taftafgo/domain workspace package (declares the
 *                 ports it needs in types.ts)
 *   technical     src/services/data, src/services/infra (implement those ports)
 * src/services/serviceContainer.ts is the only place that wires ports to implementations.
 *
 * Inside presentation, a screen is split in three: <Name>View.tsx renders its props and nothing
 * else, hooks/use<Name>ViewModel.ts reads the state layer, <Name>Screen.tsx wires the two.
 */
const PRESENTATION = '^src/(features|components|hooks|navigation)/';
const VIEW = '^src/(features|components)/.+View\\.tsx$';
const DOMAIN = '^packages/domain/src/';
const DOMAIN_ENTRY = '^packages/domain/src/index\\.ts$';
const DOMAIN_TYPES = '^packages/domain/src/types\\.ts$';
const DATA = '^src/services/data/';
const INFRA = '^src/services/infra/';
const CONTAINER = '^src/services/serviceContainer\\.ts$';

module.exports = {
  forbidden: [
    {
      name: 'domain-is-pure',
      comment:
        'The domain only depends on itself and neverthrow: no React, React Native, Expo, ' +
        'Supabase, TanStack, nor any other layer.',
      severity: 'error',
      from: { path: DOMAIN },
      to: {
        pathNot: [DOMAIN, '^node_modules/neverthrow/'],
      },
    },
    {
      name: 'domain-public-api',
      comment:
        'Outside the domain package, code imports @taftafgo/domain or @taftafgo/domain/types, ' +
        'never a file inside the package.',
      severity: 'error',
      from: { pathNot: '^packages/domain/' },
      to: { path: DOMAIN, pathNot: [DOMAIN_ENTRY, DOMAIN_TYPES] },
    },
    {
      name: 'only-the-container-creates-domain-services',
      comment:
        'The app reaches domain services through the container: elsewhere in src/, import ' +
        'entities, error codes and ports from @taftafgo/domain/types.',
      severity: 'error',
      from: { path: '^src/', pathNot: CONTAINER },
      to: { path: DOMAIN_ENTRY },
    },
    {
      name: 'infra-stays-generic',
      comment:
        'infra/ knows no business concept: it never imports data/, and only reaches the domain ' +
        'for a port it implements (@taftafgo/domain/types).',
      severity: 'error',
      from: { path: INFRA },
      to: {
        path: [DATA, PRESENTATION, '^src/state/', CONTAINER],
      },
    },
    {
      name: 'data-below-state',
      comment: 'data/ implements domain repositories; it never reaches presentation or state.',
      severity: 'error',
      from: { path: DATA },
      to: { path: [PRESENTATION, '^src/state/', CONTAINER] },
    },
    {
      name: 'presentation-goes-through-state',
      comment:
        'Screens and components call state hooks only. They may import domain entity types ' +
        '(@taftafgo/domain/types), never a service, data/, infra/ or the service container.',
      severity: 'error',
      from: { path: PRESENTATION },
      to: { path: ['^src/services/'] },
    },
    {
      name: 'views-stay-pure',
      comment:
        'A View renders the props its Screen hands it: it imports no state or data hook, no ' +
        'ViewModel and no navigation. The Screen wires its ViewModel to it.',
      severity: 'error',
      from: { path: VIEW },
      to: {
        path: [
          '^src/state/',
          '^src/navigation/',
          '/hooks/use[^/]*ViewModel\\.ts$',
          '^node_modules/@tanstack/',
          '^node_modules/@react-navigation/',
        ],
      },
    },
    {
      name: 'state-knows-no-ui',
      severity: 'error',
      from: { path: '^src/state/' },
      to: { path: [PRESENTATION] },
    },
    {
      name: 'state-uses-services-not-implementations',
      comment:
        'state/ talks to domain services obtained from the container, not to data/ or infra/.',
      severity: 'error',
      from: { path: '^src/state/' },
      to: { path: [DATA, INFRA] },
    },
    {
      name: 'only-infra-touches-supabase',
      comment: 'One technical service per technology: @supabase/* is imported by infra/ only.',
      severity: 'error',
      from: { path: '^src/', pathNot: INFRA },
      to: { path: '^node_modules/@supabase/' },
    },
    {
      name: 'only-infra-touches-secure-store',
      severity: 'error',
      from: { path: '^src/', pathNot: INFRA },
      to: { path: '^node_modules/expo-secure-store/' },
    },
    {
      name: 'only-infra-touches-mmkv',
      comment:
        'One technical service per technology: react-native-mmkv is imported by infra/ only.',
      severity: 'error',
      from: { path: '^src/', pathNot: INFRA },
      to: { path: '^node_modules/react-native-mmkv/' },
    },
    {
      name: 'only-infra-touches-crypto',
      comment: 'One technical service per technology: expo-crypto is imported by infra/ only.',
      severity: 'error',
      from: { path: '^src/', pathNot: INFRA },
      to: { path: '^node_modules/expo-crypto/' },
    },
    {
      name: 'only-infra-touches-notifications',
      comment:
        'One technical service per technology: expo-notifications is imported by infra/ only.',
      severity: 'error',
      from: { path: '^src/', pathNot: INFRA },
      to: { path: '^node_modules/expo-notifications/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      comment: 'A module nobody imports is dead code (entry points and type-only files excepted).',
      severity: 'error',
      from: {
        orphan: true,
        pathNot: ['(^|/)\\.[^/]+\\.(js|cjs|mjs|ts|json)$', '\\.d\\.ts$', '(^|/)types\\.ts$'],
      },
      to: {},
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'not-to-dev-dep',
      comment: 'Application and domain code must not depend on a devDependency.',
      severity: 'error',
      from: { path: ['^src/', DOMAIN] },
      to: { dependencyTypes: ['npm-dev'], dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'no-non-package-json',
      severity: 'error',
      from: {},
      to: { dependencyTypes: ['npm-no-pkg', 'npm-unknown'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types', 'react-native'],
      mainFields: ['react-native', 'module', 'main', 'types', 'typings'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};
