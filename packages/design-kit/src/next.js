import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js'

const KIT = '@harness/design-kit'

/**
 * Wraps an app's Next config for the design kit. Design mode is on only under `next dev` with
 * DESIGN_MODE=1, and the flag is inlined, so production builds carry no design-mode code.
 *
 * @param {import('next').NextConfig | ((phase: string, context: { defaultConfig: import('next').NextConfig }) => import('next').NextConfig | Promise<import('next').NextConfig>)} config
 */
export function withDesignKit(config = {}) {
  return async (phase, context) => {
    const base = typeof config === 'function' ? await config(phase, context) : config
    const designMode = phase === PHASE_DEVELOPMENT_SERVER && process.env.DESIGN_MODE === '1'
    const tracing = base.outputFileTracingIncludes ?? {}
    return {
      ...base,
      env: { ...base.env, DESIGN_MODE: designMode ? '1' : '0' },
      transpilePackages: [...new Set([...(base.transpilePackages ?? []), KIT])],
      // stub() reads stubs/ at runtime, so production output must ship it.
      outputFileTracingIncludes: {
        ...tracing,
        '/**/*': [...(tracing['/**/*'] ?? []), './stubs/**/*.json'],
      },
    }
  }
}
