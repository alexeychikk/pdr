/** SVGO settings for content media: `pnpm media:optimize`. */
export default {
  multipass: true,
  floatPrecision: 2,
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: { removeUnknownsAndDefaults: { keepRoleAttr: true, keepAriaAttrs: true } },
      },
    },
    'removeDimensions',
  ],
};
