import docchainExplainerPoster from '../../assets/videos/docchain-explainer.webp'
import fleetExplainerPoster from '../../assets/videos/fleet-explainer.webp'
import docchainDevelopersPoster from '../../assets/videos/docchain-developers.webp'
import fleetDevelopersPoster from '../../assets/videos/fleet-developers.webp'

/* ── The explainer and developer videos ───────────────────────────
 *
 * Four vertical films (9:16), made in igni__business-ops
 * (gtm/videos/<slug>): an explainer per module for leaders, compliance
 * people and engineers, and a developer cut of each that builds one real
 * app. The developer cuts open by sending newcomers to the explainer, so
 * the explainer always comes first.
 *
 * The files are not in this repository. Each final cut is 80 MB and a
 * web encode is still ~9 MB, which would grow the repository on every
 * re-render, as the films' own README says of `out/`. They are served
 * from `/videos/<slug>.mp4` in the site's bucket: `scripts/encode-videos.sh`
 * makes them from the final cuts, and `scripts/deploy-site.sh` uploads
 * them from a build that has them (its step 2c, which reads the slugs
 * below). Only the posters are committed.
 */

export type VideoProduct = 'docchain' | 'fleet'

export type Video = {
  slug: string
  product: VideoProduct
  kind: 'explainer' | 'developers'
  title: string
  /** Running time, as m:ss. */
  length: string
  desc: string
  poster: string
}

export const VIDEO_BASE = '/videos'

export const VIDEOS: readonly Video[] = [
  {
    slug: 'docchain-explainer',
    product: 'docchain',
    kind: 'explainer',
    title: 'DocChain, explained',
    length: '3:16',
    desc: 'From one shared folder to a record you can audit: a hash chain, lineage, watches, access decided at read and sealed approvals.',
    poster: docchainExplainerPoster,
  },
  {
    slug: 'fleet-explainer',
    product: 'fleet',
    kind: 'explainer',
    title: 'igni Fleet, explained',
    length: '3:34',
    desc: 'Why a bank’s agents belong on its own servers, not on laptops, and how Fleet gives each one a microVM that sleeps, wakes and is erased by key.',
    poster: fleetExplainerPoster,
  },
  {
    slug: 'docchain-developers',
    product: 'docchain',
    kind: 'developers',
    title: 'DocChain for developers',
    length: '3:38',
    desc: 'One real app, a bank’s risk register, built part by part: types, import, versions, access, queries, watches and agents.',
    poster: docchainDevelopersPoster,
  },
  {
    slug: 'fleet-developers',
    product: 'fleet',
    kind: 'developers',
    title: 'igni Fleet for developers',
    length: '3:33',
    desc: 'One app shipped to Fleet, a bank’s loan-file checker: spaces, events, schedules, packages, state, sites and traces.',
    poster: fleetDevelopersPoster,
  },
]
