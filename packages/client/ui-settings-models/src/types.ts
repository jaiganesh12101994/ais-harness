/** Models settings plugin configuration shared by the Host and Client faces; types only. */
import type { Volatile } from '@deepseek-ai/cordis'

/** Credential-onboarding choice; the browser receives it through its synced Config. */
export interface ModelsConfig {
  /** Offer the model-provider step automatically while no provider can serve requests. */
  credentialOnboarding: Volatile<boolean>
}
