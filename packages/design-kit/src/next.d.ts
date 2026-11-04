import type { NextConfig } from 'next'

type ConfigFunction = (
  phase: string,
  context: { defaultConfig: NextConfig }
) => NextConfig | Promise<NextConfig>

export declare function withDesignKit(config?: NextConfig | ConfigFunction): ConfigFunction
