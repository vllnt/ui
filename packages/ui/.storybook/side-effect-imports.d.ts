// Storybook loads the package stylesheets through Vite. Ambient modules cannot
// name a relative path, so this declares every `.css` side-effect import for
// the files tsconfig.storybook-setup.json checks. The build config skips it.
declare module '*.css'
