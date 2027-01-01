import igniExplainerPoster from '../../assets/videos/igni-explainer.webp'
import docchainExplainerPoster from '../../assets/videos/docchain-explainer.webp'
import fleetExplainerPoster from '../../assets/videos/fleet-explainer.webp'
import docchainDevelopersPoster from '../../assets/videos/docchain-developers.webp'
import fleetDevelopersPoster from '../../assets/videos/fleet-developers.webp'
import atlasExplainerPoster from '../../assets/videos/atlas-explainer.webp'

/* ── The explainer and developer videos ───────────────────────────
 *
 * Six vertical films (9:16), made in igni__business-ops
 * (gtm/videos/<slug>): an overview of igni as a whole for someone who
 * has never heard of it, an explainer per module for leaders, compliance
 * people and engineers, and a developer cut of each that builds one real
 * app. The overview ends by sending viewers to the module explainers, and
 * the developer cuts open by sending newcomers to them, so the overview
 * comes first and each explainer before its developer cut. Atlas is not
 * out yet: its film is marked `soon`, and only its own page shows it.
 *
 * The files are not in this repository. Each final cut is 80 MB and a
 * web encode is still ~9 MB, which would grow the repository on every
 * re-render, as the films' own README says of `out/`. They are served
 * from `/videos/<slug>.mp4` in the site's bucket: `scripts/encode-videos.sh`
 * makes them from the final cuts, and `scripts/deploy-site.sh` uploads
 * them from a build that has them (its step 2c, which reads the slugs
 * below). Only the posters are committed.
 */

export type VideoProduct = 'igni' | 'docchain' | 'fleet' | 'atlas'

export type Video = {
  slug: string
  product: VideoProduct
  kind: 'overview' | 'explainer' | 'developers'
  title: string
  /** Running time, as m:ss. */
  length: string
  desc: string
  poster: string
  /** About something not out yet: not on the landing page's shelf. */
  soon?: boolean
}

export const VIDEO_BASE = '/videos'

export const VIDEOS: readonly Video[] = [
  {
    slug: 'igni-explainer',
    product: 'igni',
    kind: 'overview',
    title: 'igni, explained',
    length: '3:10',
    desc: 'Why a bank can’t just use a cloud AI or a bare open model, and how igni’s open base, CodeIndex, DocChain and Fleet add up to agents inside its own network.',
    poster: igniExplainerPoster,
  },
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
  {
    slug: 'atlas-explainer',
    product: 'atlas',
    kind: 'explainer',
    title: 'Atlas, explained',
    length: '2:59',
    desc: 'A company driven by AI: what most try first, where it breaks, and how Atlas is designed to get there. Coming soon.',
    poster: atlasExplainerPoster,
    soon: true,
  },
]
