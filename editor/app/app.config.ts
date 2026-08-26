export default defineAppConfig({
  ui: {
    colors: {
      primary: 'neutral',
    },
    card: {
      slots: {
        root: 'rounded-none',
      },
    },
    dashboardResizeHandle: {
      base: 'hidden lg:block touch-none select-none cursor-ew-resize relative z-20 before:absolute before:inset-y-0 before:-left-2 before:-right-2 hover:bg-neutral-500/30 active:bg-neutral-500/50 transition-colors w-px',
    },
  },
})
